import { supabaseAdmin } from '@/lib/supabase';
import type { Summary, VideoLine, VideoSummary } from '@/types/dev-english';
import { isEpisodeId } from '../podcast/episodes';
import { readStoredEpisode } from '../podcast/transcripts-db';
import { readSharedTranscript } from './shared-transcripts';
import type { SummaryAnswer } from './summary';

/** Summaries in the database, shared by all learners. A failure here never stops a summary from being made. */

const TABLE = 'dev_english_summaries';
const WHOLE = 'whole';
const TIMEOUT_MS = 8000;

const warn = (what: string, err: unknown) => console.warn(`[Dev English] ${what}:`, err instanceof Error ? err.message : err);

/** Null when the database does not answer. */
export async function readSharedSummary(id: string): Promise<VideoSummary | null> {
  if (!supabaseAdmin) return null;
  try {
    const { data, error } = await supabaseAdmin
      .from(TABLE)
      .select('part, en, vi')
      .eq('source_id', id)
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
    const rows = new Map((data as (Summary & { part: string })[]).map(({ part, en, vi }) => [part, { en, vi }]));
    const overall = rows.get(WHOLE);
    rows.delete(WHOLE);
    return { ...(overall && { overall }), parts: Object.fromEntries(rows) };
  } catch (err) {
    warn('Cannot read a summary', err);
    return null;
  }
}

/** Only call this with an answer about captions that the server holds itself: see matchesCaptions. */
export async function shareSummary(id: string, keys: string[], { overall, parts }: SummaryAnswer): Promise<void> {
  if (!supabaseAdmin) return;
  const updated_at = new Date().toISOString();
  const found = [...(overall ? [{ part: WHOLE, ...overall }] : []), ...keys.flatMap((part, at) => (parts[at] ? [{ part, ...parts[at] }] : []))];
  try {
    const { error } = await supabaseAdmin
      .from(TABLE)
      .upsert(found.map(({ part, en, vi }) => ({ source_id: id, part, en, vi, updated_at })))
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
  } catch (err) {
    warn('Cannot share a summary', err);
  }
}

/** Title and captions as the server knows them. Null when it has none, or only the first part of an episode. */
export async function readCaptions(id: string, whole: boolean): Promise<{ title: string; lines: VideoLine[] } | null> {
  if (!isEpisodeId(id)) return readSharedTranscript(id);
  try {
    const transcript = (await readStoredEpisode(id))?.transcript;
    return transcript && (transcript.done || !whole) ? transcript : null;
  } catch (err) {
    warn('Cannot read captions for a summary', err);
    return null;
  }
}
