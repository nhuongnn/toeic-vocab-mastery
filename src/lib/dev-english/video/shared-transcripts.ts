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

/** Only call this with captions the server itself got from YouTube or Gemini, never with text sent by a browser. */
export async function shareTranscript({ videoId, title, author, duration, source, lines }: VideoTranscript): Promise<void> {
  if (!supabaseAdmin || lines.length === 0 || source === 'pasted') return;
  try {
    const { error } = await supabaseAdmin
      .from(TABLE)
      .upsert({ video_id: videoId, title, author, duration, source, lines, updated_at: new Date().toISOString() })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
  } catch (err) {
    console.warn('[Dev English] Cannot share captions:', err instanceof Error ? err.message : err);
  }
}
