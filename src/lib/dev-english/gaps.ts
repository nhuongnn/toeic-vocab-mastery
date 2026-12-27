import type { GapAnswer, ListeningResult } from '@/types/dev-english';
import { sameWords, splitGaps } from './text';

/** What happened to one word of the right answer. A spelling slip still means the word was heard. */
export type HeardWord =
  | { text: string; status: 'heard' }
  | { text: string; status: 'spelling'; typed: string }
  | { text: string; status: 'ending'; typed: string }
  /** With `typed`, another word was heard in its place. */
  | { text: string; status: 'missed'; typed?: string };

export interface GapCheck {
  /** Every word was heard and nothing was added. */
  ok: boolean;
  words: HeardWord[];
  /** Words typed that are not in the answer. */
  extra: string[];
}

/**
 * Short words that almost disappear in natural speech, with how they come out. Written in IPA, because
 * Vietnamese letters teach other sounds: "đờ" is not /ðə/.
 */
export const WEAK_WORDS: Record<string, string> = {
  a: 'chỉ còn một âm /ə/, dính vào từ đứng trước',
  an: 'đọc là /ən/ và nối liền sang từ sau',
  the: 'đọc lướt là /ðə/, đầu lưỡi chạm nhẹ răng trên, không phải âm "đ"',
  of: 'chỉ còn /əv/ hoặc /ə/',
  to: 'đọc lướt là /tə/',
  at: 'đọc là /ət/, âm t gần như mất',
  in: 'đọc rất nhẹ, dính vào từ đứng trước',
  on: 'đọc rất nhẹ, dính vào từ đứng trước',
  for: 'đọc lướt là /fər/',
  from: 'đọc lướt là /frəm/',
  with: 'đọc rất nhẹ, nối sang từ sau',
  and: 'thường chỉ còn /ən/',
  as: 'đọc lướt là /əz/',
  it: 'đọc là /ɪt/ rất ngắn, dính vào từ đứng trước, âm t gần như mất',
  is: 'thường chỉ còn âm /z/ hoặc /s/ dính vào từ đứng trước',
  are: 'đọc lướt là /ər/',
  was: 'đọc lướt là /wəz/',
  were: 'đọc lướt là /wər/',
  them: 'đọc lướt là /ðəm/, có khi chỉ còn /əm/',
  that: 'đọc lướt là /ðət/',
  some: 'đọc lướt là /səm/',
  me: 'đọc rất ngắn, dính vào từ đứng trước',
  you: 'đọc lướt là /jə/',
};

const ENDING_TIPS: [RegExp, string][] = [
  [/(ed|d)$/, 'đuôi -ed chỉ là một âm t hoặc d rất nhẹ, dễ mất khi từ sau bắt đầu bằng phụ âm'],
  [/'s$/, '\'s (is) chỉ là một âm "s" hoặc "z" ngắn'],
  [/('m|'re|'ve|'ll|'d)$/, 'phần viết tắt chỉ còn một âm rất ngắn ở cuối từ'],
  [/n't$/, 'âm t cuối của n\'t thường không nghe thấy, chỉ còn "n"'],
  [/s$/, 'âm s cuối từ rất nhẹ'],
  [/t$/, 'âm t cuối từ bị nuốt, miệng chỉ khép lại chứ không bật hơi'],
];

const GRAMMAR_ENDING = /^('?s|es|'?d|ed|ing|n't|'m|'re|'ve|'ll|t|r|er)?$/;

/**
 * Real words one letter away from a word in our gaps, taken from an English dictionary. Typing one of
 * them means something else was heard, so it is not a spelling slip. Extend it when gaps are added.
 */
const LOOKALIKES = new Set(
  `abort abut avert bank black bland blink caller calmed cannon chances charges cheek chick chuck eerie ever
  falling faxed fellow filed filing fined fired last leapt lease leash lest mowing read reads scent sent skill
  spelt spill stale stall staple stilt tasting texting wailing wanting wasting whale while whose wording words wore
  worms worst wring writing wrung`.split(/\s+/)
);

function clean(word: string): string {
  return word.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9']/g, '');
}

/** Letters changed, added, removed or swapped with their neighbour. */
function editDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) rows[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

/** "familier" for "familiar". Endings such as -ed and -s are what we train, so they never count as slips. */
export function isSpellingSlip(expected: string, typed: string): boolean {
  const [right, wrong] = [clean(expected), clean(typed)];
  if (right.length < 5 || right[0] !== wrong[0] || LOOKALIKES.has(wrong) || isEndingChange(right, wrong)) return false;
  return editDistance(right, wrong) <= (right.length >= 9 ? 2 : 1);
}

/** Same word with another ending: fix and fixed, finished and finishes, spent and spend. */
function isEndingChange(right: string, wrong: string): boolean {
  let shared = 0;
  while (shared < Math.min(right.length, wrong.length) && right[shared] === wrong[shared]) shared += 1;
  return shared > 0 && GRAMMAR_ENDING.test(right.slice(shared)) && GRAMMAR_ENDING.test(wrong.slice(shared));
}

function compareWord(expected: string, typed: string): HeardWord {
  if (sameWords(expected, typed)) return { text: expected, status: 'heard' };
  if (isSpellingSlip(expected, typed)) return { text: expected, status: 'spelling', typed };
  if (isEndingChange(clean(expected), clean(typed))) return { text: expected, status: 'ending', typed };
  return { text: expected, status: 'missed', typed };
}

const COST = { heard: 0, spelling: 0.2, ending: 0.6, missed: 1.6 } as const;

const LONG_FORMS: Record<string, string> = { "'s": 'is', "'m": 'am', "'re": 'are', "'ve": 'have', "'ll": 'will', "n't": 'not' };

/** "it is" and "it's" are the same answer. Write the typed words the way the right answer does. */
function matchShortForms(right: string[], typed: string): string {
  let text = typed.replace(/[’‘`]/g, "'");
  right.forEach((word, at) => {
    const long = clean(word).replace(/(n't|'(?:s|m|re|ve|ll))$/, (ending) => ` ${LONG_FORMS[ending]}`);
    if (long.includes(' ')) text = text.replace(new RegExp(`\\b${long}\\b`, 'gi'), word);
    if (right[at + 1] === 'is') text = text.replace(new RegExp(`\\b${clean(word)}'s\\b`, 'gi'), `${word} is`);
  });
  return text;
}

/** Line up the typed words with the right ones and say what happened to each. */
export function checkGap(expected: string, typed: string): GapCheck {
  const right = expected.split(/\s+/).filter(Boolean);
  const mine = matchShortForms(right, typed).split(/\s+/).filter((word) => clean(word));
  // Other short forms, such as "gonna", can have a different number of words.
  if (sameWords(expected, typed)) return { ok: true, words: right.map((text) => ({ text, status: 'heard' })), extra: [] };

  const pairs = right.map((word) => mine.map((other) => compareWord(word, other)));
  const cost = Array.from({ length: right.length + 1 }, () => new Array<number>(mine.length + 1).fill(0));
  for (let i = right.length; i >= 0; i -= 1) {
    for (let j = mine.length; j >= 0; j -= 1) {
      if (i === right.length || j === mine.length) {
        cost[i][j] = right.length - i + mine.length - j;
      } else {
        cost[i][j] = Math.min(COST[pairs[i][j].status] + cost[i + 1][j + 1], 1 + cost[i + 1][j], 1 + cost[i][j + 1]);
      }
    }
  }

  const words: HeardWord[] = [];
  const extra: string[] = [];
  let i = 0;
  let j = 0;
  while (i < right.length || j < mine.length) {
    if (i < right.length && j < mine.length && cost[i][j] === COST[pairs[i][j].status] + cost[i + 1][j + 1]) {
      words.push(pairs[i][j]);
      i += 1;
      j += 1;
    } else if (i < right.length && cost[i][j] === 1 + cost[i + 1][j]) {
      words.push({ text: right[i], status: 'missed' });
      i += 1;
    } else {
      extra.push(mine[j]);
      j += 1;
    }
  }
  const ok = extra.length === 0 && words.every(({ status }) => status === 'heard' || status === 'spelling');
  return { ok, words, extra };
}

/** Why a word was hard to hear, or null for a full word that should have been clear. */
export function getSoundTip(word: HeardWord): string | null {
  const text = clean(word.text);
  if (word.status === 'missed') return WEAK_WORDS[text] ?? null;
  if (word.status !== 'ending' || text.length <= clean(word.typed).length) return null;
  return ENDING_TIPS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** Words lost to the ear: not heard at all, or heard without their ending. */
export function getLostWords(checks: GapCheck[]): HeardWord[] {
  return checks.flatMap(({ words }) => words.filter(({ status }) => status === 'missed' || status === 'ending'));
}

/** Gone without a trace, or heard as another short word. "banana" for "them" is something else. */
function isReduced(word: HeardWord): boolean {
  if (getSoundTip(word) === null) return false;
  return word.status !== 'missed' || word.typed === undefined || WEAK_WORDS[clean(word.typed)] !== undefined;
}

/** Every miss is a swallowed word or ending, so there is no need to ask the learner for the reason. */
export function isSwallowed(checks: GapCheck[]): boolean {
  const lost = getLostWords(checks);
  return lost.length > 0 && checks.every(({ extra }) => extra.length === 0) && lost.every(isReduced);
}

/** A nudge for the second try that does not give the words away. */
export function getGapHint(checks: GapCheck[]): string {
  if (!isSwallowed(checks)) return 'Có từ chưa đúng.';
  const lost = getLostWords(checks);
  const endings = lost.filter(({ status }) => status === 'ending').length;
  const swapped = lost.filter((word) => word.status === 'missed' && word.typed !== undefined).length;
  const gone = lost.length - endings - swapped;
  const parts = [
    gone > 0 && `thiếu ${gone} từ ngắn bị đọc lướt`,
    swapped > 0 && `nhầm ${swapped} từ ngắn bị đọc lướt`,
    endings > 0 && `sai âm cuối của ${endings} từ`,
  ];
  return `Gần đúng rồi: ${parts.filter(Boolean).join(', ')}.`;
}

export function checkLine(text: string, answer: Pick<GapAnswer, 'typed'>): GapCheck[] {
  return splitGaps(text).gaps.map((gap, at) => checkGap(gap, answer.typed[at] ?? ''));
}

export interface LineScore {
  correct: number;
  total: number;
  /** Lines that came out right only after hearing them again slowly or seeing the first letters. */
  helpedLines: number;
}

/** Counted from what was typed, so answers saved before spelling slips were forgiven count the same way. */
export function scoreLines(
  lines: { text: string }[],
  gaps: ListeningResult['gaps'] | undefined
): LineScore {
  const score: LineScore = { correct: 0, total: 0, helpedLines: 0 };
  lines.forEach(({ text }, index) => {
    const answer = gaps?.[index];
    if (!answer) return;
    const checks = checkLine(text, answer);
    score.correct += checks.filter(({ ok }) => ok).length;
    score.total += checks.length;
    if ((answer.slow || answer.hinted) && checks.every(({ ok }) => ok)) score.helpedLines += 1;
  });
  return score;
}
