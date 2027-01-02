import type { DevEnglishProgress, DevItem, VideoLine, VideoNote, VideoNoteKind, VideoRecord } from '@/types/dev-english';
import { getDevItem } from '@/data/dev-english';
import { isEpisodeId } from '../podcast/episodes';
import { MAX_DUE_FOR_NEW, cardId, dueCardIds, getCardItemId, introduceItem } from '../progress';

/** A phrase of the lessons, or one the learner saved from a video. */
export function findItem(progress: DevEnglishProgress, id: string): DevItem | undefined {
  return getDevItem(id) ?? progress.notes[id];
}

/** Due cards whose phrase still exists. */
export function findDueCards(progress: DevEnglishProgress, now?: Date): string[] {
  return dueCardIds(progress, now).filter((id) => findItem(progress, getCardItemId(id)));
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

interface NoteDraft {
  kind: VideoNoteKind;
  videoId: string;
  videoTitle: string;
  line: VideoLine;
  /** Words from `from` up to, not including, `to`. */
  from: number;
  to: number;
  meaningVi: string;
  useWhenVi: string;
  exampleVi: string;
}

export function splitWords(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** The chosen words without the comma or full stop that follows them. */
export function getTarget(text: string, from: number, to: number): string {
  return splitWords(text).slice(from, to).join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

export function createNote(draft: NoteDraft, now: Date = new Date()): VideoNote {
  const { line, from, to } = draft;
  const words = splitWords(line.text);
  const target = getTarget(line.text, from, to);
  const chosen = words.slice(from, to).join(' ');
  const at = chosen.indexOf(target);
  const marked = `${chosen.slice(0, at)}[[${target}]]${chosen.slice(at + target.length)}`;
  return {
    // The same phrase saved from two videos is one card, not two.
    id: `note:${slug(target)}`,
    kind: draft.kind,
    text: target,
    meaningVi: draft.meaningVi.trim(),
    useWhenVi: draft.useWhenVi.trim(),
    example: [...words.slice(0, from), marked, ...words.slice(to)].join(' '),
    exampleVi: draft.exampleVi.trim(),
    match: `\\b${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
    videoId: draft.videoId,
    videoTitle: draft.videoTitle,
    start: line.start,
    end: line.end,
    createdAt: now.toISOString(),
  };
}

/** While too many cards are due, a note is kept without a card, as new phrases of the lessons are. */
export function saveNote(progress: DevEnglishProgress, note: VideoNote, now: Date = new Date()): DevEnglishProgress {
  const next = { ...progress, notes: { ...progress.notes, [note.id]: note }, updatedAt: now.toISOString() };
  return findDueCards(progress, now).length > MAX_DUE_FOR_NEW ? next : introduceItem(next, note.id, false, now);
}

export function deleteNote(progress: DevEnglishProgress, id: string, now: Date = new Date()): DevEnglishProgress {
  const notes = { ...progress.notes };
  const cards = { ...progress.cards };
  delete notes[id];
  delete cards[cardId(id)];
  return { ...progress, notes, cards, updatedAt: now.toISOString() };
}

/** Videos and podcast episodes are studied in the same way, but kept apart. */
const getGroup = (id: string) => (isEpisodeId(id) ? 'podcasts' : 'videos');

export function findRecord(progress: DevEnglishProgress, id: string): VideoRecord | undefined {
  return progress[getGroup(id)][id];
}

/** Takes a video or an episode off the lists. What was saved from it stays. */
export function forgetRecord(progress: DevEnglishProgress, id: string, now: Date = new Date()): DevEnglishProgress {
  const rest = { ...progress[getGroup(id)] };
  delete rest[id];
  return { ...progress, [getGroup(id)]: rest, updatedAt: now.toISOString() };
}

/** Taking the mark off a video that was never opened removes it from the list. */
export function setLearning(
  progress: DevEnglishProgress,
  videoId: string,
  learning: boolean,
  info: { title: string; author: string },
  now: Date = new Date()
): DevEnglishProgress {
  const next = updateVideo(progress, videoId, ({ title, author }) => ({ title: title || info.title, author: author || info.author, learning }), now);
  const { duration, time, parts } = next[getGroup(videoId)][videoId];
  return !learning && !duration && !time && Object.keys(parts).length === 0 ? forgetRecord(next, videoId, now) : next;
}

export function updateVideo(
  progress: DevEnglishProgress,
  videoId: string,
  change: (record: VideoRecord) => Partial<VideoRecord>,
  now: Date = new Date()
): DevEnglishProgress {
  const updatedAt = now.toISOString();
  const group = getGroup(videoId);
  const current = progress[group][videoId] ?? { title: '', author: '', time: 0, duration: 0, parts: {}, updatedAt };
  return {
    ...progress,
    [group]: { ...progress[group], [videoId]: { ...current, ...change(current), updatedAt } },
    updatedAt,
  };
}
