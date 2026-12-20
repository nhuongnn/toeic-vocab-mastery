import type { Correction, DevChatMessage, ErrorType, MistakeTopicId } from '@/types/dev-english';
import { matchInOrder, toTokens } from './text';
import { PAST_TO_BASE } from './verbs';

const BE = new Set(['am', 'is', 'are', 'was', 'were']);
const ARTICLES = new Set(['a', 'an', 'the']);
const BEFORE_PARTICIPLE = new Set([...BE, 'be', 'been', 'being', 'have', 'has', 'had', 'get', 'got', 'getting']);
const SINGULAR = new Set(['it', 'he', 'she', 'this', 'that', 'everything', 'everyone', 'nothing', 'someone']);
const MAX_REASONS = 2;

/**
 * "it's" counts as "it is", so adding the 's is seen as adding "is". A dropped apostrophe ("its broken")
 * is chat style, so a word that only lacks the apostrophe of the other sentence is split the same way.
 */
function toWords(text: string, other = ''): string[] {
  const contracted = new Set(toTokens(other).flatMap((token) => (token.endsWith("'s") ? [token.replace("'", '')] : [])));
  return toTokens(text).flatMap((token) => {
    if (token.endsWith("'s")) return [token.slice(0, -2), 'is'];
    return contracted.has(token) ? [token.slice(0, -1), 'is'] : [token];
  });
}

/** "manage" or "spended" was typed where "managed" or "spent" was needed. Returns the base form. */
function findPastBase(typed: string, past: string): string | null {
  if (typed === past) return null;
  const base = PAST_TO_BASE[past];
  if (base) return [base, `${base}ed`, `${base}d`].includes(typed) ? base : null;
  return [`${typed}ed`, `${typed}d`, typed.replace(/y$/, 'ied')].includes(past) ? typed : null;
}

interface Finding {
  topic: MistakeTopicId | 'agreement';
  whyVi: string;
}

/** Compare the two sentences word by word and name the familiar mistakes between them. */
function compare(original: string, fixed: string): Finding[] {
  const typed = toWords(original, fixed);
  const right = toWords(fixed);
  const kept = matchInOrder(right, typed);
  // Follow the same match through the typed words, so a word that only moved counts as removed and added.
  const matched = right.filter((_, at) => kept[at]);
  let next = 0;
  const removed = typed.filter((word) => {
    if (word !== matched[next]) return true;
    next += 1;
    return false;
  });
  const added = right.flatMap((word, at) => (kept[at] ? [] : [{ word, previous: right[at - 1], next: right[at + 1] }]));
  const findings: Finding[] = [];

  const be = added.find(({ word }) => BE.has(word));
  if (be && !removed.some((word) => BE.has(word))) {
    findings.push({
      topic: 'be',
      whyVi: `Thiếu "${be.word}": trước tính từ, V-ing và dạng bị động phải có am, is, are, was hoặc were.`,
    });
  }
  for (const { word, previous } of added) {
    const base = BEFORE_PARTICIPLE.has(previous) ? undefined : removed.map((old) => findPastBase(old, word)).find(Boolean);
    if (!base) continue;
    findings.push({ topic: 'past', whyVi: `Quá khứ của "${base}" là "${word}".` });
    break;
  }
  const agreement = added.find(
    ({ word, previous }) => SINGULAR.has(previous) && removed.some((old) => word === `${old}s` || word === `${old}es`)
  );
  if (agreement) {
    findings.push({ topic: 'agreement', whyVi: `"${agreement.previous}" là số ít, nên động từ là "${agreement.word}".` });
  }
  const article = added.find(({ word }) => ARTICLES.has(word));
  if (article) {
    const swapped = removed.find((word) => ARTICLES.has(word));
    findings.push({
      topic: 'article',
      whyVi: swapped
        ? `Ở đây dùng "${article.word}", không dùng "${swapped}".`
        : `Thiếu "${article.word}" trước "${article.next}": danh từ đếm được thường cần a, an hoặc the.`,
    });
  }
  return findings;
}

/** A prepared explanation of the familiar mistakes, or null when the change is of another kind. */
export function explainMistakes(original: string, fixed: string): string | null {
  const reasons = compare(original, fixed).slice(0, MAX_REASONS);
  return reasons.length > 0 ? reasons.map(({ whyVi }) => whyVi).join(' ') : null;
}

export function findMistakeTopics(original: string, fixed: string): MistakeTopicId[] {
  return compare(original, fixed).flatMap(({ topic }) => (topic === 'agreement' ? [] : [topic]));
}

/** The AI files a missing "is" under five different types, so the most frequent mistake would never be counted. */
export function getErrorType(original: string, correction: Correction): ErrorType {
  return findMistakeTopics(original, correction.fixed).includes('be') ? 'missing-be' : correction.errorType;
}

export interface MistakeExample {
  original: string;
  fixed: string;
}

/** The learner's own corrected messages for each topic, oldest first. */
export function groupMistakes(chat: DevChatMessage[]): Record<MistakeTopicId, MistakeExample[]> {
  const groups: Record<MistakeTopicId, MistakeExample[]> = { be: [], article: [], past: [] };
  for (const { from, text, correction, dismissed } of chat) {
    if (from !== 'me' || !correction || dismissed) continue;
    for (const topic of findMistakeTopics(text, correction.fixed)) {
      groups[topic].push({ original: text, fixed: correction.fixed });
    }
  }
  return groups;
}
