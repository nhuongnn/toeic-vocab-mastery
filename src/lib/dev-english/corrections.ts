import type { Correction, ErrorType } from '@/types/dev-english';
import { matchInOrder, sameWords, similarity, toTokens } from './text';

/**
 * Mistakes Vietnamese developers make often enough to check by rule. The AI can miss them
 * (it accepted "how to fix this error?" in testing), and its explanations are sometimes muddled.
 */
interface Rule {
  find: RegExp;
  fix: string | ((...groups: string[]) => string);
  whyVi: string;
  errorType: ErrorType;
}

const IRREGULAR_PAST: Record<string, string> = {
  broke: 'break', came: 'come', did: 'do', found: 'find', gave: 'give', got: 'get', knew: 'know', made: 'make',
  ran: 'run', saw: 'see', sent: 'send', took: 'take', went: 'go', wrote: 'write', built: 'build', thought: 'think',
};

const REGULAR_PAST: Record<string, string> = {
  worked: 'work', fixed: 'fix', tested: 'test', deployed: 'deploy', merged: 'merge', failed: 'fail',
  finished: 'finish', changed: 'change', checked: 'check', happened: 'happen', crashed: 'crash',
  tried: 'try', noticed: 'notice', realized: 'realize', updated: 'update', pushed: 'push', started: 'start',
  reviewed: 'review', called: 'call', passed: 'pass', used: 'use', wanted: 'want', needed: 'need',
};

const PAST_TO_BASE = { ...IRREGULAR_PAST, ...REGULAR_PAST };
const PAST_FORMS = Object.keys(PAST_TO_BASE).join('|');

const RULES: Rule[] = [
  {
    find: new RegExp(`\\b(did ?n['’]?t|did not) (${PAST_FORMS})\\b`, 'i'),
    fix: (_all, aux, verb) => `${aux} ${PAST_TO_BASE[verb.toLowerCase()]}`,
    whyVi: 'Sau didn\'t dùng động từ nguyên mẫu, vì "did" đã mang nghĩa quá khứ rồi.',
    errorType: 'verb-form',
  },
  {
    find: new RegExp(`\\b(did) (i|you|we|they|he|she|it) (${PAST_FORMS})\\b`, 'i'),
    fix: (_all, aux, subject, verb) => `${aux} ${subject} ${PAST_TO_BASE[verb.toLowerCase()]}`,
    whyVi: 'Trong câu hỏi với did, động từ chính trở về nguyên mẫu.',
    errorType: 'verb-form',
  },
  {
    find: /^(\s*(?:(?:hey|hi|so|ok|and|but)[, ]+)?)how to ([^?]+\?)\s*$/i,
    fix: (_all, lead, rest) => `${lead}how do I ${rest}`,
    whyVi: 'Câu hỏi cần trợ động từ: "How do I…?". "How to…" chỉ dùng cho tiêu đề bài viết.',
    errorType: 'question',
  },
  {
    find: /\b(i|we|they|you)(?:'m| am| are|'re) (dis)?agree\b/i,
    fix: (_all, subject, dis) => `${subject} ${dis ?? ''}agree`,
    whyVi: '"Agree" đã là động từ, không dùng thêm am/is/are.',
    errorType: 'verb-form',
  },
  {
    find: /\b(discuss(?:ed|ing|es)?) about\b/i,
    fix: (_all, verb) => verb,
    whyVi: '"Discuss" đi thẳng với tân ngữ, không có "about".',
    errorType: 'preposition',
  },
  {
    find: /\b(explain(?:ed|s)?) (me|us)\b/i,
    fix: (_all, verb, who) => `${verb} to ${who}`,
    whyVi: '"Explain" cần "to" trước người nghe: explain to me.',
    errorType: 'preposition',
  },
  {
    find: /\b(i|we|they) very (like|love|want|need|appreciate)\b/i,
    fix: (_all, subject, verb) => `${subject} really ${verb}`,
    whyVi: '"Very" không đứng trước động từ, dùng "really".',
    errorType: 'word-choice',
  },
  {
    // Only at the start of a clause: "I see what you mean" and "what you want is a queue" are correct.
    find: /(^\s*|[.!?,]\s*|\b(?:so|but|and|hey|sorry|wait)\s+)what (you|he|she|they) (mean|think|want|need)\b(?![^?]*\b(?:is|are|was)\b)(?=[^?]*\?)/i,
    fix: (_all, lead, who, verb) => `${lead}what ${/^(he|she)$/i.test(who) ? 'does' : 'do'} ${who} ${verb}`,
    whyVi: 'Câu hỏi cần trợ động từ do/does trước chủ ngữ.',
    errorType: 'question',
  },
  {
    find: /\b(he|she) (?:don'?t|do not)\b/i,
    fix: (_all, subject) => `${subject} doesn't`,
    whyVi: 'He/she đi với doesn\'t.',
    errorType: 'agreement',
  },
  {
    // "waiting my turn" is the one common exception.
    find: /\b(wait(?:ed|ing)?) (your|his|her|their|you|him|them)\b(?! turns?\b)/i,
    fix: (_all, verb, who) => `${verb} for ${who}`,
    whyVi: '"Wait" cần "for" trước người hoặc việc mình đợi: waiting for your review.',
    errorType: 'preposition',
  },
  {
    // "continue to ping the server" and "continue to staging" are correct.
    find: /\b(continue[sd]?) to (?!(?:ping|bring|ring|string|staging|testing|training|onboarding|pricing|billing)\b)(\w{2,}ing)\b/i,
    fix: (_all, verb, action) => `${verb} ${action}`,
    whyVi: 'Sau "continue" dùng một trong hai cách: continue writing hoặc continue to write.',
    errorType: 'verb-form',
  },
];

function applyRule(rule: Rule, text: string): string {
  return typeof rule.fix === 'string' ? text.replace(rule.find, rule.fix) : text.replace(rule.find, rule.fix);
}

export function correctByRule(message: string): Correction | null {
  const rule = RULES.find((candidate) => candidate.find.test(message));
  if (!rule) return null;
  return { fixed: applyRule(rule, message).trim(), whyVi: rule.whyVi, errorType: rule.errorType };
}

/** Below this the AI rewrote the message, or corrected an earlier one by mistake. */
const MIN_SIMILARITY = 0.5;

const ERROR_TYPES: ErrorType[] = [
  'tense', 'question', 'verb-form', 'agreement', 'article', 'preposition', 'word-choice', 'word-order', 'other',
];

/** Pairs of wordings that are both fine in chat. The AI keeps swapping the first for the second. */
const SAME_IN_CHAT: [RegExp, string][] = [
  [/\bturned out\b/gi, 'turns out'],
  [/\bcould (you|i|we)\b/gi, 'can $1'],
  [/\bwould you\b/gi, 'will you'],
  [/\bprobs?\b/gi, 'probably'],
  [/\blemme\b/gi, 'let me'],
  [/\bkinda\b/gi, 'kind of'],
  [/\bgotta\b/gi, 'have to'],
  [/\bdunno\b/gi, "don't know"],
  [/\bidk\b/gi, "i don't know"],
  [/\blmk\b/gi, 'let me know'],
  [/\b(?:cuz|cos)\b/gi, 'because'],
  [/\b(?:thx|ty)\b/gi, 'thanks'],
  [/\b(?:pls|plz)\b/gi, 'please'],
  [/\b(?:tmr|tmrw)\b/gi, 'tomorrow'],
  [/\brn\b/gi, 'right now'],
  [/\bok\b/gi, 'okay'],
];

const CLAUSE_OPENERS = new Set(['but', 'and', 'so', 'or', 'because', 'then', 'yep', 'yeah', 'yes', 'no', 'nope', 'okay', 'sorry', 'thanks']);

/** Words developers drop at the start of a clause: "(it) should be done", "(the) tests pass", "(do you) want me to…?" */
const DROPPABLE =
  /^(?:(?:i|we|it|that|this|they|there|you)(?: (?:am|are|is|was|have|had|will|would|did|do))?|it's|that's|there's|the|(?:do|did|are|have) (?:you|we|i))$/;

function toChatTokens(text: string): { token: string; opensClause: boolean }[] {
  const even = SAME_IN_CHAT.reduce((result, [from, to]) => result.replace(from, to), text);
  return even.split(/[,.;:!?\n]+/).flatMap((clause) => {
    const tokens = toTokens(clause);
    return tokens.map((token, index) => ({ token, opensClause: index === 0 || CLAUSE_OPENERS.has(tokens[index - 1]) }));
  });
}

/**
 * True when the AI only restyled the message: casing, punctuation, politeness, spelled-out short forms,
 * or words that are normally left out in chat. Every word the learner typed must still be there.
 */
export function isOnlyStyle(message: string, fixed: string): boolean {
  if (sameWords(message, fixed)) return true;
  const typed = toChatTokens(message).map(({ token }) => token);
  const changed = toChatTokens(fixed);
  const kept = matchInOrder(changed.map(({ token }) => token), typed);
  if (kept.filter(Boolean).length !== typed.length) return false;

  for (let at = 0; at < changed.length; at += 1) {
    if (kept[at]) continue;
    let end = at;
    while (end + 1 < changed.length && !kept[end + 1] && !changed[end + 1].opensClause) end += 1;
    const added = changed.slice(at, end + 1).map(({ token }) => token).join(' ');
    if (!changed[at].opensClause || !DROPPABLE.test(added)) return false;
    // "was working on it" is normal chat, "is working now" is a missing subject.
    if (added !== 'the' && /^(?:is|are|am|has)$/.test(changed[end + 1]?.token ?? '')) return false;
    at = end;
  }
  return true;
}

const VIETNAMESE_MARKS = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

export interface AiCorrection {
  fixed?: unknown;
  why?: unknown;
  errorType?: unknown;
  /** "optional" marks a suggestion that a native speaker would not need. */
  level?: unknown;
}

/**
 * Combine the AI's correction with the rules. Rules win on the explanation; the AI's sentence is kept
 * when it already solves the same mistake, since it may fix something else too.
 */
export function mergeCorrections(
  message: string,
  ai: AiCorrection | null | undefined
): Correction | null {
  const fromRule = correctByRule(message);
  const suggested = typeof ai?.fixed === 'string' && ai.level !== 'optional' ? ai.fixed.trim() : '';
  const fixed = similarity(suggested, message) >= MIN_SIMILARITY ? suggested : '';
  const aiChangedWords = fixed.length > 0 && !isOnlyStyle(message, fixed);

  if (fromRule) {
    const aiSolvedIt = aiChangedWords && correctByRule(fixed) === null;
    return aiSolvedIt ? { ...fromRule, fixed } : fromRule;
  }
  if (!aiChangedWords) return null;
  const errorType = ERROR_TYPES.includes(ai?.errorType as ErrorType) ? (ai?.errorType as ErrorType) : 'other';
  const why = typeof ai?.why === 'string' ? ai.why.trim() : '';
  // The AI sometimes drops the Vietnamese marks, which is hard to read. Naming the mistake is clearer.
  const whyVi = VIETNAMESE_MARKS.test(why) ? why : `${ERROR_TYPE_LABELS[errorType]}.`;
  return { fixed, whyVi, errorType };
}

export const ERROR_TYPE_LABELS: Record<ErrorType, string> = {
  tense: 'Thì của động từ',
  question: 'Cách đặt câu hỏi',
  'verb-form': 'Dạng của động từ',
  agreement: 'Hòa hợp chủ ngữ và động từ',
  article: 'Mạo từ a/an/the',
  preposition: 'Giới từ',
  'word-choice': 'Chọn từ',
  'word-order': 'Trật tự từ',
  other: 'Lỗi khác',
};
