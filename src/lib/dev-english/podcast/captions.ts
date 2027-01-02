import type { Episode } from '@/types/dev-english';
import { cuesToLines } from '../video/transcript';
import { transcribePart } from './transcribe';
import { addPart, readStoredEpisode, startEpisode, type StoredEpisode } from './transcripts-db';

/** The row of an episode that has no captions yet. */
export async function openEpisode(episode: Episode): Promise<StoredEpisode> {
  await startEpisode(episode);
  const stored = await readStoredEpisode(episode.id);
  if (!stored) throw new Error('the new row is missing');
  return stored;
}

/** Writes down and stores the next few minutes. Null when somebody else stored the same part first. */
export async function writeNextPart({ transcript, audioUrl, next: from }: StoredEpisode): Promise<StoredEpisode | null> {
  const { cues, next, done } = await transcribePart(audioUrl, from, `${transcript.author}. ${transcript.title}`);
  const lines = [...transcript.lines, ...cuesToLines(cues)];
  if (!(await addPart(transcript.videoId, from, { lines, next, done }))) return null;
  return { transcript: { ...transcript, lines, reached: next.time, done }, audioUrl, next };
}
