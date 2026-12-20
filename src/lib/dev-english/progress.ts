import type {
  Correction,
  DevChatMessage,
  DevEnglishProgress,
  DevItem,
  DevSession,
  ErrorType,
  ListeningResult,
  SessionRecord,
} from '@/types/dev-english';
import type { SRSCard } from '@/types/progress';
import { calculateSM2, createNewCard, isCardDue } from '@/lib/srs';
import { getErrorType } from './mistakes';
import { countWords, itemUsedIn } from './text';

export const DEV_ENGLISH_STORAGE_KEY = 'dev_english_v1';
export const SESSION_STEPS = ['review', 'listen', 'learn', 'chat', 'wrap'] as const;
export type SessionStep = (typeof SESSION_STEPS)[number];
/** One card took about 30 seconds in the trial week, so this is 7 to 8 minutes. */
export const REVIEW_BATCH = 15;
/** A session may list more phrases; the rest are offered as extra. */
export const NEW_ITEMS_PER_SESSION = 6;
const DAY_MS = 24 * 60 * 60 * 1000;
const HISTORY_LIMIT = 20;

export type CardSkill = 'listen' | 'type';

export function cardId(itemId: string, skill: CardSkill): string {
  return `${itemId}#${skill}`;
}

export function splitCardId(id: string): { itemId: string; skill: CardSkill } {
  const at = id.lastIndexOf('#');
  return { itemId: id.slice(0, at), skill: id.slice(at + 1) as CardSkill };
}

export function createEmptyProgress(): DevEnglishProgress {
  return { version: 1, cards: {}, sessions: {}, mistakeDrills: {}, updatedAt: new Date(0).toISOString() };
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
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : empty.updatedAt,
  };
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

/** Grade one card. quality follows SM-2: 4 = recalled, 1 = not recalled. */
export function reviewCard(
  progress: DevEnglishProgress,
  id: string,
  correct: boolean,
  now: Date = new Date()
): DevEnglishProgress {
  const next = calculateSM2(progress.cards[id] ?? createNewCard(id), correct ? 4 : 1);
  return {
    ...progress,
    cards: { ...progress.cards, [id]: { ...next, history: (next.history ?? []).slice(-HISTORY_LIMIT) } },
    updatedAt: now.toISOString(),
  };
}

/**
 * Put newly met items into the review queue for tomorrow. Cards that already exist are left alone.
 * Learning counts as the first repetition, so a card remembered tomorrow rests for 6 days. Otherwise
 * every card would return two days in a row and the third session would open with 40 reviews.
 */
export function introduceItems(
  progress: DevEnglishProgress,
  itemIds: string[],
  now: Date = new Date()
): DevEnglishProgress {
  const cards = { ...progress.cards };
  for (const itemId of itemIds) {
    for (const skill of ['listen', 'type'] as const) {
      const id = cardId(itemId, skill);
      if (!cards[id]) {
        const nextReview = new Date(now.getTime() + DAY_MS).toISOString();
        cards[id] = { ...createNewCard(id), repetitions: 1, interval: 1, nextReview };
      }
    }
  }
  return { ...progress, cards, updatedAt: now.toISOString() };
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

/** Known means both hearing it and typing it have lasted. One forgotten card brings it back to learning. */
export function getItemStatus(progress: DevEnglishProgress, itemId: string): ItemStatus {
  const cards = (['listen', 'type'] as const).map((skill) => progress.cards[cardId(itemId, skill)]);
  if (cards.every((card) => card === undefined)) return 'new';
  return cards.every((card) => card !== undefined && card.repetitions >= KNOWN_REPETITIONS) ? 'known' : 'learning';
}

export interface ChatStats {
  turns: number;
  words: number;
  errors: number;
  errorsPer100Words: number;
  averageReplySeconds: number | null;
  reveals: number;
  usedItemIds: string[];
  corrections: { original: string; correction: Correction }[];
  errorTypes: { type: ErrorType; count: number }[];
}

export function getChatStats(chat: DevChatMessage[], items: DevItem[]): ChatStats {
  const mine = chat.filter((message) => message.from === 'me');
  const corrected = mine.filter((message) => message.correction && !message.dismissed);
  const words = countWords(mine.map((message) => message.text));
  const times = mine.flatMap((message) => (message.replySeconds === undefined ? [] : [message.replySeconds]));
  const counts = new Map<ErrorType, number>();
  for (const { correction, text } of corrected) {
    if (!correction) continue;
    const type = getErrorType(text, correction);
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return {
    turns: mine.length,
    words,
    errors: corrected.length,
    errorsPer100Words: words ? Math.round((corrected.length / words) * 1000) / 10 : 0,
    averageReplySeconds: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    reveals: chat.filter((message) => message.from === 'partner' && message.revealed).length,
    usedItemIds: items.filter((item) => mine.some((message) => itemUsedIn(item, message.text))).map((item) => item.id),
    corrections: corrected.map((message) => ({ original: message.text, correction: message.correction as Correction })),
    errorTypes: [...counts].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
  };
}

/** Gaps filled correctly while listening to the conversation. The podcast is a bonus and is not counted. */
export function getListeningScore(record: SessionRecord | undefined): { correct: number; total: number } {
  const rows = Object.values(record?.listening.dialogue?.gaps ?? {});
  return {
    correct: rows.reduce((sum, row) => sum + row.correct, 0),
    total: rows.reduce((sum, row) => sum + row.total, 0),
  };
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
