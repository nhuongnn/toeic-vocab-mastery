import type {
  Correction,
  DevChatMessage,
  DevEnglishProgress,
  DevItem,
  DevSession,
  ErrorType,
  ListeningResult,
  SessionRecord,
  VideoNote,
  VideoRecord,
} from '@/types/dev-english';
import type { SRSCard } from '@/types/progress';
import { calculateSM2, createNewCard, isCardDue } from '@/lib/srs';
import { countErrors } from './corrections';
import { scoreLines, type LineScore } from './gaps';
import { getErrorType } from './mistakes';
import { countWords, itemUsedIn } from './text';

export const DEV_ENGLISH_STORAGE_KEY = 'dev_english_v1';
export const SESSION_STEPS = ['review', 'listen', 'learn', 'chat', 'wrap'] as const;
export type SessionStep = (typeof SESSION_STEPS)[number];
/** One card took about 30 seconds in the trial week, so this is 7 to 8 minutes. */
export const REVIEW_BATCH = 15;
/** A session may list more phrases; the rest are offered as extra. */
export const NEW_ITEMS_PER_SESSION = 6;
/** Two rounds of review. Above this, new phrases wait, or old ones come back weeks late and are forgotten. */
export const MAX_DUE_FOR_NEW = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const HISTORY_LIMIT = 20;

const CARD_SUFFIX = '#type';
/** Phrases used to have a second card, which was too easy to say anything and doubled the reviews. */
const OLD_LISTEN_SUFFIX = '#listen';

/** One card per phrase: type it from its meaning, then hear the sentence. */
export function cardId(itemId: string): string {
  return `${itemId}${CARD_SUFFIX}`;
}

export function getCardItemId(id: string): string {
  return id.slice(0, id.lastIndexOf('#'));
}

export function createEmptyProgress(): DevEnglishProgress {
  return { version: 1, cards: {}, sessions: {}, mistakeDrills: {}, notes: {}, videos: {}, channels: {}, blogs: {}, podcasts: {}, updatedAt: new Date(0).toISOString() };
}

export function createSessionRecord(now: Date): SessionRecord {
  return {
    status: 'started',
    step: 0,
    updatedAt: now.toISOString(),
    listening: {},
    typedItems: {},
    drills: {},
    chat: [],
    retyped: {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readListening(value: unknown): SessionRecord['listening'] {
  const listening: SessionRecord['listening'] = {};
  if (!isRecord(value)) return listening;
  for (const source of ['dialogue', 'podcast'] as const) {
    const result = value[source];
    if (isRecord(result)) {
      listening[source] = { ...(result as Partial<ListeningResult>), gaps: isRecord(result.gaps) ? (result.gaps as ListeningResult['gaps']) : {} };
    }
  }
  return listening;
}

function readNotes(value: unknown): DevEnglishProgress['notes'] {
  const notes: DevEnglishProgress['notes'] = {};
  for (const [id, note] of Object.entries(isRecord(value) ? value : {})) {
    if (!isRecord(note)) continue;
    const texts = [note.text, note.example, note.exampleVi, note.meaningVi, note.match, note.videoId, note.createdAt];
    if (!texts.every((text) => typeof text === 'string')) continue;
    if (typeof note.start !== 'number' || typeof note.end !== 'number') continue;
    notes[id] = { useWhenVi: '', videoTitle: '', ...(note as Partial<VideoNote>), id } as VideoNote;
  }
  return notes;
}

function readVideos(value: unknown): DevEnglishProgress['videos'] {
  const videos: DevEnglishProgress['videos'] = {};
  for (const [id, video] of Object.entries(isRecord(value) ? value : {})) {
    if (!isRecord(video) || typeof video.title !== 'string' || typeof video.updatedAt !== 'string') continue;
    videos[id] = {
      title: video.title,
      author: typeof video.author === 'string' ? video.author : '',
      time: typeof video.time === 'number' ? video.time : 0,
      duration: typeof video.duration === 'number' ? video.duration : 0,
      parts: isRecord(video.parts) ? (video.parts as VideoRecord['parts']) : {},
      ...(video.learning === true && { learning: true }),
      updatedAt: video.updatedAt,
    };
  }
  return videos;
}

function readChannels(value: unknown): DevEnglishProgress['channels'] {
  const channels: DevEnglishProgress['channels'] = {};
  for (const [id, channel] of Object.entries(isRecord(value) ? value : {})) {
    if (!isRecord(channel) || typeof channel.name !== 'string' || typeof channel.addedAt !== 'string') continue;
    channels[id] = { name: channel.name, addedAt: channel.addedAt };
  }
  return channels;
}

function readBlogs(value: unknown): DevEnglishProgress['blogs'] {
  const blogs: DevEnglishProgress['blogs'] = {};
  for (const [id, blog] of Object.entries(isRecord(value) ? value : {})) {
    if (!isRecord(blog) || typeof blog.name !== 'string' || typeof blog.addedAt !== 'string') continue;
    if (typeof blog.url !== 'string' || !/^https:\/\//.test(blog.url)) continue;
    blogs[id] = { name: blog.name, url: blog.url, addedAt: blog.addedAt, ...(blog.removed === true && { removed: true }) };
  }
  return blogs;
}

/** Read saved progress. Anything unreadable is dropped instead of breaking the page. */
export function parseProgress(raw: string | null): DevEnglishProgress {
  const empty = createEmptyProgress();
  if (!raw) return empty;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (!isRecord(data) || data.version !== 1) return empty;

  const cards: DevEnglishProgress['cards'] = {};
  for (const [id, card] of Object.entries(isRecord(data.cards) ? data.cards : {})) {
    if (id.endsWith(OLD_LISTEN_SUFFIX)) continue;
    if (isRecord(card) && typeof card.nextReview === 'string' && typeof card.interval === 'number') {
      cards[id] = { ...createNewCard(id), ...(card as Partial<SRSCard>), wordId: id };
    }
  }
  const sessions: DevEnglishProgress['sessions'] = {};
  for (const [id, saved] of Object.entries(isRecord(data.sessions) ? data.sessions : {})) {
    if (!isRecord(saved)) continue;
    const base = createSessionRecord(new Date(0));
    const step = typeof saved.step === 'number' ? saved.step : 0;
    sessions[id] = {
      ...base,
      ...(saved as Partial<SessionRecord>),
      status: saved.status === 'done' ? 'done' : 'started',
      step: Math.min(Math.max(0, step), SESSION_STEPS.length - 1),
      listening: readListening(saved.listening),
      typedItems: isRecord(saved.typedItems) ? (saved.typedItems as SessionRecord['typedItems']) : {},
      drills: isRecord(saved.drills) ? (saved.drills as SessionRecord['drills']) : {},
      retyped: isRecord(saved.retyped) ? (saved.retyped as SessionRecord['retyped']) : {},
      chat: Array.isArray(saved.chat) ? (saved.chat as DevChatMessage[]) : [],
    };
  }
  const mistakeDrills = Object.fromEntries(
    Object.entries(isRecord(data.mistakeDrills) ? data.mistakeDrills : {}).filter(
      (entry): entry is [string, boolean] => typeof entry[1] === 'boolean'
    )
  );
  return {
    version: 1,
    cards,
    sessions,
    mistakeDrills,
    notes: readNotes(data.notes),
    videos: readVideos(data.videos),
    channels: readChannels(data.channels),
    blogs: readBlogs(data.blogs),
    podcasts: readVideos(data.podcasts),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : empty.updatedAt,
  };
}

/** Progress from a backup file, or null when the file holds none. */
export function parseBackup(raw: string): DevEnglishProgress | null {
  const progress = parseProgress(raw);
  return isProgressEmpty(progress) ? null : progress;
}

export function isProgressEmpty({ cards, sessions, notes, videos, channels, blogs, podcasts }: DevEnglishProgress): boolean {
  return [cards, sessions, notes, videos, channels, blogs, podcasts].every((group) => Object.keys(group).length === 0);
}

export function updateSession(
  progress: DevEnglishProgress,
  sessionId: string,
  change: (record: SessionRecord) => Partial<SessionRecord>,
  now: Date = new Date()
): DevEnglishProgress {
  const current = progress.sessions[sessionId] ?? createSessionRecord(now);
  return {
    ...progress,
    sessions: { ...progress.sessions, [sessionId]: { ...current, ...change(current), updatedAt: now.toISOString() } },
    updatedAt: now.toISOString(),
  };
}

const START_EASE = createNewCard('').easinessFactor;

/**
 * Grade one card. quality follows SM-2: 1 = not recalled, 4 = recalled, which leaves the ease as it is.
 * After a miss each recall counts as 5, so the ease climbs back to where it started. With 4 alone it
 * could only fall, and a card missed once would come back too often forever.
 */
export function reviewCard(
  progress: DevEnglishProgress,
  id: string,
  correct: boolean,
  now: Date = new Date()
): DevEnglishProgress {
  const card = progress.cards[id] ?? createNewCard(id);
  const recalled = card.easinessFactor < START_EASE ? 5 : 4;
  const next = calculateSM2(card, correct ? recalled : 1);
  return {
    ...progress,
    cards: { ...progress.cards, [id]: { ...next, history: (next.history ?? []).slice(-HISTORY_LIMIT) } },
    updatedAt: now.toISOString(),
  };
}

/**
 * Put a newly met phrase into the review queue for tomorrow. A card that already exists is left alone.
 * Typing it right counts as the first repetition, so remembering it tomorrow earns a 6-day rest.
 * A phrase missed a minute after reading it was not forgotten, only not learned yet: it has to be
 * recalled two days in a row first, and its ease stays untouched.
 */
export function introduceItem(
  progress: DevEnglishProgress,
  itemId: string,
  correct: boolean,
  now: Date = new Date()
): DevEnglishProgress {
  const id = cardId(itemId);
  if (progress.cards[id]) return progress;
  const nextReview = new Date(now.getTime() + DAY_MS).toISOString();
  const card: SRSCard = { ...createNewCard(id), repetitions: correct ? 1 : 0, interval: 1, nextReview };
  return { ...progress, cards: { ...progress.cards, [id]: card }, updatedAt: now.toISOString() };
}

/**
 * Cards due today, most overdue first. A card learned at 21:00 counts as due the whole next day,
 * so studying a little earlier the following evening still brings it back.
 */
export function dueCardIds(progress: DevEnglishProgress, now: Date = new Date()): string[] {
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  return Object.values(progress.cards)
    .filter((card) => isCardDue(card, endOfToday))
    .sort((a, b) => a.nextReview.localeCompare(b.nextReview) || a.wordId.localeCompare(b.wordId))
    .map((card) => card.wordId);
}

export type ItemStatus = 'new' | 'learning' | 'known';

/** Learned, recalled a day later, then recalled again after 6 more days. */
const KNOWN_REPETITIONS = 3;

/** Known means it has lasted. Forgetting it once brings it back to learning. */
export function getItemStatus(progress: DevEnglishProgress, itemId: string): ItemStatus {
  const card = progress.cards[cardId(itemId)];
  if (!card) return 'new';
  return card.repetitions >= KNOWN_REPETITIONS ? 'known' : 'learning';
}

export interface ChatStats {
  turns: number;
  words: number;
  /** Places that had to be repaired. One message can hold several. */
  errors: number;
  errorsPer100Words: number;
  averageReplySeconds: number | null;
  reveals: number;
  usedItemIds: string[];
  corrections: { original: string; correction: Correction }[];
  /** Number of messages whose main mistake is of this type. */
  errorTypes: { type: ErrorType; count: number }[];
}

export function getChatStats(chat: DevChatMessage[], items: DevItem[]): ChatStats {
  const mine = chat.filter((message) => message.from === 'me');
  const corrected = mine.filter((message) => message.correction && !message.dismissed);
  const words = countWords(mine.map((message) => message.text));
  const times = mine.flatMap((message) => (message.replySeconds === undefined ? [] : [message.replySeconds]));
  const counts = new Map<ErrorType, number>();
  let errors = 0;
  for (const { correction, text } of corrected) {
    if (!correction) continue;
    errors += countErrors(text, correction.fixed);
    const type = getErrorType(text, correction);
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return {
    turns: mine.length,
    words,
    errors,
    errorsPer100Words: words ? Math.round((errors / words) * 1000) / 10 : 0,
    averageReplySeconds: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    reveals: chat.filter((message) => message.from === 'partner' && message.revealed).length,
    usedItemIds: items.filter((item) => mine.some((message) => itemUsedIn(item, message.text))).map((item) => item.id),
    corrections: corrected.map((message) => ({ original: message.text, correction: message.correction as Correction })),
    errorTypes: [...counts].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
  };
}

/** Gaps filled correctly while listening to the conversation. The podcast is a bonus and is not counted. */
export function getListeningScore(
  session: DevSession,
  record: SessionRecord | undefined
): LineScore {
  return scoreLines(session.dialogue.lines, record?.listening.dialogue?.gaps);
}

/** Steps with real work that are not finished yet. Reviews depend on the day, so they never count as open. */
export function getOpenSteps(session: DevSession, record: SessionRecord | undefined): SessionStep[] {
  const open: SessionStep[] = [];
  if (record?.listening.dialogue?.relisten === undefined) open.push('listen');
  const learned =
    session.itemIds.slice(0, NEW_ITEMS_PER_SESSION).every((id) => record?.typedItems[id] !== undefined) &&
    session.grammar.drills.every((drill) => record?.drills[drill.id] !== undefined);
  if (!learned) open.push('learn');
  if (!record?.chatEnded) open.push('chat');
  if (record?.status !== 'done') open.push('wrap');
  return open;
}

export function getNextSession(progress: DevEnglishProgress, sessions: DevSession[]): DevSession | null {
  return sessions.find((session) => progress.sessions[session.id]?.status !== 'done') ?? null;
}
