import { supabaseAdmin } from '@/lib/supabase';
import type { VideoTranscript } from '@/types/dev-english';

/**
 * Captions shared between the app on the learner's machine and the deployed site. YouTube refuses the
 * site's server, so a video has to be opened on the machine once. A failure here never blocks a video.
 */

const TABLE = 'dev_english_transcripts';
const TIMEOUT_MS = 8000;

export async function readSharedTranscript(videoId: string): Promise<VideoTranscript | null> {
  if (!supabaseAdmin) return null;
  try {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .select('title, author, duration, source, lines')
      .eq('video_id', videoId)
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS))
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? { videoId, ...(data as Omit<VideoTranscript, 'videoId'>) } : null;
  } catch (err) {
    console.warn('[Dev English] Cannot read shared captions:', err instanceof Error ? err.message : err);
    return null;
  }
}

/** Who wrote the stored captions of each video. Videos without any are left out; null when that is unknown. */
export async function readCaptionSources(ids: string[]): Promise<Record<string, VideoTranscript['source']> | null> {
  if (!supabaseAdmin) return null;
  const sources: Record<string, VideoTranscript['source']> = {};
  // The ids go into the address of the request, which must not become too long.
  for (let at = 0; at < ids.length; at += 100) {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .select('video_id, source')
      .in('video_id', ids.slice(at, at + 100))
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) {
      console.warn('[Dev English] Cannot read caption sources:', error.message);
      return null;
    }
    for (const { video_id, source } of data) sources[video_id] = source;
  }
  return sources;
}

/** Every video whose captions AI wrote, also those no longer in the list of a channel. Null when that is unknown. */
export async function listAiTranscripts(): Promise<{ id: string; title: string; author: string }[] | null> {
  if (!supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin
    .from(TABLE)
    .select('video_id, title, author')
    .eq('source', 'ai')
    .order('updated_at', { ascending: false })
    .limit(1000)
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) {
    console.warn('[Dev English] Cannot list AI captions:', error.message);
    return null;
  }
  return data.map(({ video_id, title, author }) => ({ id: video_id, title, author }));
}

const MAX_WANTED = 200;

/** Videos that have no captions or only those of AI, newest first. Null when that is unknown. */
export async function listWantedCaptions(): Promise<string[] | null> {
  if (!supabaseAdmin) return null;
  const [{ data, error }, byAi] = await Promise.all([
    supabaseAdmin
      .from('dev_english_videos')
      .select('video_id')
      .order('published_at', { ascending: false })
      .limit(500)
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS)),
    listAiTranscripts(),
  ]);
  if (error) console.warn('[Dev English] Cannot list videos:', error.message);
  if (error || !byAi) return null;
  const listed = data.map(({ video_id }) => video_id as string);
  const sources = await readCaptionSources(listed);
  if (!sources) return null;
  const wanted = listed.filter((id) => !sources[id] || sources[id] === 'ai');
  // Videos opened from a link are in no channel's list.
  return [...new Set([...wanted, ...byAi.map(({ id }) => id)])].slice(0, MAX_WANTED);
}

/**
 * Stores YouTube's own captions unless there are some already: false then, and null when it failed.
 * The database decides, so two phones or a job at the same moment cannot undo each other.
 */
export async function addOriginal({ videoId, title, author, duration, source, lines }: VideoTranscript): Promise<boolean | null> {
  if (!supabaseAdmin || source === 'ai' || source === 'pasted') return null;
  const row = { video_id: videoId, title, author, duration, source, lines, updated_at: new Date().toISOString() };
  try {
    const added = await supabaseAdmin
      .from(TABLE)
      .upsert(row, { onConflict: 'video_id', ignoreDuplicates: true })
      .select('video_id')
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (added.error) throw new Error(added.error.message);
    if (added.data.length > 0) return true;
    const replaced = await supabaseAdmin
      .from(TABLE)
      .update(row)
      .eq('video_id', videoId)
      .eq('source', 'ai')
      .select('video_id')
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (replaced.error) throw new Error(replaced.error.message);
    return replaced.data.length > 0;
  } catch (err) {
    console.warn('[Dev English] Cannot add captions:', err instanceof Error ? err.message : err);
    return null;
  }
}

/** Only call this with captions the server itself got from YouTube or Gemini, never with text sent by a browser. */
export async function shareTranscript({ videoId, title, author, duration, source, lines }: VideoTranscript): Promise<boolean> {
  if (!supabaseAdmin || lines.length === 0 || source === 'pasted') return false;
  try {
    const { error } = await supabaseAdmin
      .from(TABLE)
      .upsert(
        { video_id: videoId, title, author, duration, source, lines, updated_at: new Date().toISOString() },
        // AI takes minutes. YouTube's own captions may have arrived meanwhile, and they are better.
        { onConflict: 'video_id', ignoreDuplicates: source === 'ai' },
      )
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
    return true;
  } catch (err) {
    console.warn('[Dev English] Cannot share captions:', err instanceof Error ? err.message : err);
    return false;
  }
}
