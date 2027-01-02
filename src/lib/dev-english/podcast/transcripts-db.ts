import { supabaseAdmin } from '@/lib/supabase';
import type { Episode, PodcastCaptions, PodcastTranscript, VideoLine } from '@/types/dev-english';
import type { Place } from './transcribe';

/** Captions of episodes in the database, shared by all learners. */

const TABLE = 'dev_english_podcast_transcripts';
const TIMEOUT_MS = 8000;
const MAX_LISTED = 1000;

interface Row {
  title: string;
  show: string;
  audio_url: string;
  duration: number;
  lines: VideoLine[];
  next_byte: number;
  next_time: number;
  done: boolean;
}

export interface StoredEpisode {
  transcript: PodcastTranscript;
  audioUrl: string;
  next: Place;
}

function client() {
  if (!supabaseAdmin) throw new Error('no database');
  return supabaseAdmin;
}

/** Null when nothing was written down yet. Throws when the database does not answer. */
export async function readStoredEpisode(id: string): Promise<StoredEpisode | null> {
  const { data, error } = await client()
    .from(TABLE)
    .select('title, show, audio_url, duration, lines, next_byte, next_time, done')
    .eq('episode_id', id)
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS))
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { title, show, audio_url, duration, lines, next_byte, next_time, done } = data as Row;
  return {
    transcript: { videoId: id, title, author: show, duration, source: 'ai', lines, reached: next_time, done },
    audioUrl: audio_url,
    next: { byte: Number(next_byte), time: next_time },
  };
}

/** The first row of an episode, without any captions yet. One that is already there stays as it is. */
export async function startEpisode({ id, title, show, audioUrl, duration }: Episode): Promise<void> {
  const { error } = await client()
    .from(TABLE)
    .upsert({ episode_id: id, title, show, audio_url: audioUrl, duration }, { onConflict: 'episode_id', ignoreDuplicates: true })
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) throw new Error(error.message);
}

/** Adds a part. False when another learner added the same one first: theirs stays. */
export async function addPart(id: string, from: Place, part: { lines: VideoLine[]; next: Place; done: boolean }): Promise<boolean> {
  const { data, error } = await client()
    .from(TABLE)
    .update({
      lines: part.lines,
      next_byte: part.next.byte,
      next_time: part.next.time,
      done: part.done,
      updated_at: new Date().toISOString(),
    })
    .eq('episode_id', id)
    .eq('next_byte', from.byte)
    .eq('done', false)
    .select('episode_id')
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) throw new Error(error.message);
  return data.length > 0;
}

export async function listCaptions(): Promise<PodcastCaptions> {
  const { data, error } = await client()
    .from(TABLE)
    .select('episode_id, next_time, done')
    .gt('next_time', 0)
    .order('updated_at', { ascending: false })
    .limit(MAX_LISTED)
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.map(({ episode_id, next_time, done }) => [episode_id, { reached: next_time as number, done: done as boolean }]));
}
