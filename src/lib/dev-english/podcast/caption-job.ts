import type { Episode, PodcastCaptions } from '@/types/dev-english';
import { canUseProvider } from '@/lib/ai/system-ai-settings';
import { isCloudflareAiConfigured } from '@/lib/cloudflare-ai';
import { openEpisode, writeNextPart } from './captions';
import { findShow } from './episodes';
import { fetchEpisodes } from './feed-server';
import { PART_SECONDS, QuotaError } from './transcribe';
import { listCaptions, readStoredEpisode } from './transcripts-db';

/** Writes captions for new episodes every night, a few minutes of sound at a time. */

/** The other shows run for one to two hours. Learners ask for those themselves. */
const SHOWS = ['softskills', 'news'];
/** Seconds of sound per night. The free share of Workers AI is enough for about 210 minutes a day, and pictures and chat need it too. */
export const NIGHTLY_SECONDS = 90 * 60;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** Parts may start until here. The slowest one takes 175 seconds and the route ends at 300. */
const WORK_MS = 120_000;

/** Unfinished episodes first, then those of the last 30 days, newest first. */
export function pickEpisodes(episodes: Episode[], captions: PodcastCaptions, now: number): string[] {
  const unfinished = Object.keys(captions).filter((id) => !captions[id].done && SHOWS.includes(id.split('/')[0]));
  const fresh = episodes
    .filter(({ id, publishedAt }) => !captions[id] && now - Date.parse(publishedAt) <= MAX_AGE_MS)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return [...unfinished, ...fresh.map(({ id }) => id)];
}

export interface PodcastJobSummary {
  done: string[];
  failed: string[];
  parts: number;
  /** Seconds of sound used tonight, by earlier runs too. */
  used: number;
  more: boolean;
}

async function readNewest(): Promise<Episode[]> {
  const feeds = await Promise.allSettled(SHOWS.map((id) => fetchEpisodes(findShow(id)!)));
  return feeds.flatMap((feed) => {
    if (feed.status === 'fulfilled') return feed.value;
    console.warn('[Dev English] Podcast job skips a show:', feed.reason);
    return [];
  });
}

export async function runPodcastJob(startedAt: number, used: number): Promise<PodcastJobSummary> {
  const summary: PodcastJobSummary = { done: [], failed: [], parts: 0, used, more: false };
  if (!canUseProvider('cloudflare') || !isCloudflareAiConfigured()) return summary;
  const [episodes, captions] = await Promise.all([readNewest(), listCaptions()]);
  const known = new Map(episodes.map((episode) => [episode.id, episode]));

  for (const id of pickEpisodes(episodes, captions, Date.now())) {
    try {
      const episode = known.get(id);
      let stored = (await readStoredEpisode(id)) ?? (episode ? await openEpisode(episode) : null);
      while (stored && !stored.transcript.done) {
        if (summary.used >= NIGHTLY_SECONDS) return summary;
        if (Date.now() > startedAt + WORK_MS) {
          // Without progress the next run would only do the same again.
          summary.more = summary.parts > 0;
          return summary;
        }
        // Counted before it is known to work, so that failures cannot go on all night.
        summary.used += PART_SECONDS;
        stored = await writeNextPart(stored);
        if (!stored) break;
        summary.parts++;
        if (stored.transcript.done) summary.done.push(id);
      }
    } catch (err) {
      console.warn(`[Dev English] Podcast job failed for ${id}:`, err instanceof Error ? err.message : err);
      // What is written stays, and tomorrow night goes on from there.
      if (err instanceof QuotaError) return summary;
      summary.failed.push(id);
    }
  }
  return summary;
}
