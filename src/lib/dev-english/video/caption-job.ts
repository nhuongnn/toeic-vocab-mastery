import type { FeedVideo, VideoTranscript } from '@/types/dev-english';
import { videoChannels } from '@/data/dev-english/video-channels';
import { isGeminiConfigured } from '@/lib/ai/gemini-provider';
import { canUseProvider } from '@/lib/ai/system-ai-settings';
import { supabaseAdmin } from '@/lib/supabase';
import { MAX_AI_SECONDS, estimateAiMs, measureSeconds, transcribeWithAi } from './ai-captions';
import { askForTranscript } from './captions-server';
import { fetchChannel } from './channels-server';
import { CHANNEL_ID, MAX_ADDED_CHANNELS } from './channels';
import { readCaptionSources, shareTranscript } from './shared-transcripts';
import { storeVideos, type ChannelVideo } from './videos-db';

/** Gets captions for the newest videos of all channels, a few videos per run. */

const JOBS = 'dev_english_caption_jobs';
/**
 * Seconds of video AI may write down in one day. Free Gemini accounts get 8 hours of YouTube a day, every part
 * is heard at least twice, and the learner needs some of it too.
 */
const DAILY_AI_SECONDS = 2 * 60 * 60;
const DAY_MS = 20 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;
/** Channels that post rarely list videos from months ago. AI's daily share is for the new ones. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** Requests to Gemini may start until here. The last one can take 100 seconds and the route ends at 300. */
const WORK_MS = 185_000;
/** YouTube started to refuse after about 30 videos in 90 seconds. */
const YOUTUBE_PAUSE_MS = 3000;
const YOUTUBE_REST_MS = 30_000;
/** A run that was cut off leaves its row behind. */
const STALE_MS = 6 * 60 * 1000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface JobRow {
  video_id: string;
  status: 'running' | 'done' | 'failed' | 'skipped';
  attempts: number;
  ai_seconds: number;
  updated_at: string;
}

/** Newest first, without videos that are over 30 days old, have captions, are hopeless, or are being worked on. */
export function pickVideos(videos: FeedVideo[], captioned: Set<string>, jobs: Map<string, JobRow>, now: number): FeedVideo[] {
  const seen = new Set<string>();
  return videos
    .filter(({ id, publishedAt }) => {
      if (seen.has(id) || captioned.has(id) || now - Date.parse(publishedAt) > MAX_AGE_MS) return false;
      seen.add(id);
      const job = jobs.get(id);
      if (!job) return true;
      if (job.status === 'skipped' || job.attempts >= MAX_ATTEMPTS) return false;
      // One try a day: what failed a minute ago will most likely fail again.
      if (job.status === 'failed') return now - Date.parse(job.updated_at) > DAY_MS;
      return job.status !== 'running' || now - Date.parse(job.updated_at) > STALE_MS;
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

async function readChannelIds(): Promise<string[]> {
  const builtIn = new Set(videoChannels.map(({ id }) => id));
  const ids = new Set(builtIn);
  const { data, error } = await supabaseAdmin!.from('dev_english_progress').select('channels:data->channels');
  if (error) console.warn('[Dev English] Caption job cannot read added channels:', error.message);
  for (const { channels } of (data ?? []) as { channels: unknown }[]) {
    const added = Object.keys(channels && typeof channels === 'object' ? channels : {});
    // Those already there are built-in channels this learner deleted. They must not use up the learner's places.
    added.filter((id) => CHANNEL_ID.test(id) && !builtIn.has(id)).slice(0, MAX_ADDED_CHANNELS).forEach((id) => ids.add(id));
  }
  return [...ids];
}

export async function readVideos(): Promise<ChannelVideo[]> {
  const ids = await readChannelIds();
  const feeds = await Promise.allSettled(ids.map(fetchChannel));
  return feeds.flatMap((feed, at) => {
    if (feed.status === 'fulfilled') return (feed.value?.videos ?? []).map((video) => ({ ...video, channelId: ids[at] }));
    console.warn('[Dev English] Caption job skips a channel:', feed.reason);
    return [];
  });
}

async function readJobs(): Promise<Map<string, JobRow>> {
  const { data, error } = await supabaseAdmin!
    .from(JOBS)
    .select('video_id, status, attempts, ai_seconds, updated_at')
    .order('updated_at', { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return new Map((data as JobRow[]).map((row) => [row.video_id, row]));
}

async function saveJob(row: Omit<JobRow, 'updated_at'> & { reason?: string }): Promise<void> {
  const { error } = await supabaseAdmin!.from(JOBS).upsert({ reason: '', ...row, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export interface JobSummary {
  done: string[];
  failed: string[];
  skipped: string[];
  left: number;
  more: boolean;
}

export async function runCaptionJob(startedAt: number): Promise<JobSummary> {
  const summary: JobSummary = { done: [], failed: [], skipped: [], left: 0, more: false };
  if (!supabaseAdmin) return summary;
  const jobs = await readJobs();
  const now = Date.now();
  // Another run is at work, and it starts the next one itself.
  if ([...jobs.values()].some((job) => job.status === 'running' && now - Date.parse(job.updated_at) < STALE_MS)) return summary;

  const videos = await readVideos();
  // Also fills the lists of channels that nobody opens for a while.
  await storeVideos(videos);
  const sources = await readCaptionSources([...new Set(videos.map(({ id }) => id))]);
  if (!sources) throw new Error('cannot read which videos have captions');
  const queue = pickVideos(videos, new Set(Object.keys(sources)), jobs, now);
  let aiSeconds = [...jobs.values()]
    .filter((job) => now - Date.parse(job.updated_at) < DAY_MS)
    .reduce((total, job) => total + job.ai_seconds, 0);
  const stopAt = startedAt + WORK_MS;
  const useAi = canUseProvider('gemini') && isGeminiConfigured();
  /** YouTube answers a learner's machine but refuses Vercel, which the first video of a run shows. */
  const onVercel = Boolean(process.env.VERCEL);
  let youtubeAnswers = true;
  let youtubeCount = 0;
  let handled = 0;
  let outOfTime = false;

  for (const video of queue) {
    if (Date.now() > stopAt) {
      outOfTime = true;
      break;
    }
    const attempts = (jobs.get(video.id)?.attempts ?? 0) + 1;
    const row = { video_id: video.id, attempts, ai_seconds: 0 };
    let transcript: VideoTranscript | null = null;
    if (youtubeAnswers) {
      if (youtubeCount > 0) await wait(YOUTUBE_PAUSE_MS);
      const answer = await askForTranscript(video.id);
      transcript = answer.transcript;
      youtubeAnswers = Boolean(transcript?.duration) && !answer.refused;
      if (youtubeAnswers) youtubeCount++;
      else if (youtubeCount > 0 || !onVercel) {
        // Too many questions: a short ban. The next run asks again, rather than using up the AI.
        console.warn('[Dev English] Caption job: YouTube refuses for now');
        if (youtubeCount > 0) await wait(YOUTUBE_REST_MS);
        outOfTime = true;
        break;
      }
    }
    try {
      if (!transcript?.lines.length) {
        if (!useAi) break;
        const duration = transcript?.duration || (await measureSeconds(video.id));
        if (duration > MAX_AI_SECONDS) {
          await saveJob({ ...row, status: 'skipped', reason: `too long: ${duration} seconds` });
          summary.skipped.push(video.id);
          handled++;
          continue;
        }
        // A shorter video further down may still fit into today's share.
        if (aiSeconds + duration > DAILY_AI_SECONDS) continue;
        if (Date.now() + estimateAiMs(duration) > stopAt && summary.done.length + summary.failed.length > 0) {
          outOfTime = true;
          break;
        }
        aiSeconds += duration;
        row.ai_seconds = duration;
        await saveJob({ ...row, status: 'running' });
        const lines = await transcribeWithAi(video.id, duration, stopAt);
        if (lines.length === 0) {
          await saveJob({ ...row, status: 'skipped', reason: 'no English speech' });
          summary.skipped.push(video.id);
          handled++;
          continue;
        }
        transcript = { videoId: video.id, title: video.title, author: video.author, duration, source: 'ai', lines };
      }
      if (!(await shareTranscript(transcript))) throw new Error('cannot store the captions');
      await saveJob({ ...row, status: 'done' });
      summary.done.push(video.id);
    } catch (err) {
      const reason = (err instanceof Error ? err.message : String(err)).slice(0, 300);
      console.warn(`[Dev English] Caption job failed for ${video.id}:`, reason);
      await saveJob({ ...row, status: 'failed', reason });
      summary.failed.push(video.id);
    }
    handled++;
  }
  summary.left = queue.length - handled;
  // Without progress the next run would only do the same again.
  summary.more = outOfTime && handled > 0;
  return summary;
}
