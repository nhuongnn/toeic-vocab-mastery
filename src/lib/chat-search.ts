import { extractMarkdownTextLeaves } from './markdown-parser';

export interface TextMatchSegment {
  text: string;
  isMatch: boolean;
  matchIndex: number;
}

export interface SearchableChatMessage {
  id: string;
  content: string;
  translation?: string;
  isMarkdown?: boolean;
}

export interface ChatMessageMatchRange {
  contentStart: number;
  contentCount: number;
  translationStart: number;
  translationCount: number;
  totalInMessage: number;
}

export interface ConversationSearchIndex {
  query: string;
  totalMatches: number;
  byMessageId: Record<string, ChatMessageMatchRange>;
  matchedMessageIds: string[];
}

/** Normalize a conversation search query by trimming leading and trailing whitespace. */
export function normalizeChatSearchQuery(query: string): string {
  return query.trim();
}

/** Count non-overlapping case-insensitive occurrences of query in text. */
export function countTextSearchMatches(text: string, query: string): number {
  const needle = normalizeChatSearchQuery(query).toLowerCase();
  if (!text || !needle) return 0;

  const haystack = text.toLowerCase();
  let count = 0;
  let cursor = 0;

  while (cursor <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, cursor);
    if (idx === -1) break;
    count += 1;
    cursor = idx + needle.length;
  }

  return count;
}

/** Split text into alternating non-match and match segments with deterministic match indices. */
export function splitTextWithSearchMatches(
  text: string,
  query: string,
  startMatchIndex = 0
): { segments: TextMatchSegment[]; matchCount: number } {
  if (!text) {
    return { segments: [], matchCount: 0 };
  }

  const needle = normalizeChatSearchQuery(query).toLowerCase();
  if (!needle) {
    return {
      segments: [{ text, isMatch: false, matchIndex: -1 }],
      matchCount: 0,
    };
  }

  const haystack = text.toLowerCase();
  const segments: TextMatchSegment[] = [];
  let cursor = 0;
  let matchCount = 0;

  while (cursor <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, cursor);
    if (idx === -1) break;

    if (idx > cursor) {
      segments.push({
        text: text.slice(cursor, idx),
        isMatch: false,
        matchIndex: -1,
      });
    }

    segments.push({
      text: text.slice(idx, idx + needle.length),
      isMatch: true,
      matchIndex: startMatchIndex + matchCount,
    });

    matchCount += 1;
    cursor = idx + needle.length;
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      isMatch: false,
      matchIndex: -1,
    });
  }

  return { segments, matchCount };
}

/** Count matches across rendered markdown text leaves so counts stay aligned with MarkdownMessage. */
export function countMarkdownSearchMatches(content: string, query: string): number {
  if (!content || !normalizeChatSearchQuery(query)) return 0;
  const leaves = extractMarkdownTextLeaves(content);
  let total = 0;
  for (const leaf of leaves) {
    total += countTextSearchMatches(leaf, query);
  }
  return total;
}

/** Build a deterministic match index map for all messages in a conversation. */
export function buildConversationSearchIndex(
  messages: SearchableChatMessage[],
  query: string
): ConversationSearchIndex {
  const normalized = normalizeChatSearchQuery(query);
  const byMessageId: Record<string, ChatMessageMatchRange> = {};
  const matchedMessageIds: string[] = [];

  if (!normalized) {
    return {
      query: '',
      totalMatches: 0,
      byMessageId,
      matchedMessageIds,
    };
  }

  let runningTotal = 0;

  for (const msg of messages) {
    const contentStart = runningTotal;
    const contentCount = msg.isMarkdown
      ? countMarkdownSearchMatches(msg.content, normalized)
      : countTextSearchMatches(msg.content, normalized);
    runningTotal += contentCount;

    const translationStart = runningTotal;
    const translationCount = msg.translation
      ? countTextSearchMatches(msg.translation, normalized)
      : 0;
    runningTotal += translationCount;

    const totalInMessage = contentCount + translationCount;
    byMessageId[msg.id] = {
      contentStart,
      contentCount,
      translationStart,
      translationCount,
      totalInMessage,
    };

    if (totalInMessage > 0) {
      matchedMessageIds.push(msg.id);
    }
  }

  return {
    query: normalized,
    totalMatches: runningTotal,
    byMessageId,
    matchedMessageIds,
  };
}

/** Wrap around to the next or previous match index within [0, total - 1]. */
export function getNextMatchIndex(
  current: number,
  total: number,
  direction: 'next' | 'prev'
): number {
  if (total <= 0) return 0;
  const normalizedCurrent = Math.max(0, Math.min(current, total - 1));
  if (direction === 'next') {
    return (normalizedCurrent + 1) % total;
  }
  return (normalizedCurrent - 1 + total) % total;
}
