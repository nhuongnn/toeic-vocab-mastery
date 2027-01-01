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

/** Only call this with captions the server itself got from YouTube or Gemini, never with text sent by a browser. */
export async function shareTranscript({ videoId, title, author, duration, source, lines }: VideoTranscript): Promise<boolean> {
  if (!supabaseAdmin || lines.length === 0 || source === 'pasted') return false;
  try {
    const { error } = await supabaseAdmin
      .from(TABLE)
      .upsert({ video_id: videoId, title, author, duration, source, lines, updated_at: new Date().toISOString() })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
    return true;
  } catch (err) {
    console.warn('[Dev English] Cannot share captions:', err instanceof Error ? err.message : err);
    return false;
  }
}
