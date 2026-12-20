import type { DevItem, GrammarDrill } from '@/types/dev-english';

/** Sounds people make while thinking. Missing them in a dictation is not a mistake. */
const FILLERS = new Set(['um', 'uh', 'like']);

const CONTRACTIONS: [RegExp, string][] = [
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/n't\b/g, ' not'],
  [/\b(i)'m\b/g, '$1 am'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
  [/\bgonna\b/g, 'going to'],
  [/\bwanna\b/g, 'want to'],
  [/\bgrey\b/g, 'gray'],
];

/** Chat users drop apostrophes, so "dont" and "don't" must compare as equal. */
const MISSING_APOSTROPHES: Record<string, string> = {
  dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", wont: "won't", isnt: "isn't",
  arent: "aren't", wasnt: "wasn't", werent: "weren't", havent: "haven't", hasnt: "hasn't",
  couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't", im: "i'm", ive: "i've",
  youre: "you're", theyre: "they're", thats: "that's", whats: "what's",
};

export function toTokens(text: string): string[] {
  let clean = text.toLowerCase().replace(/[’‘`]/g, "'");
  clean = clean.replace(/[a-z]+/g, (word, at: number) =>
    clean[at - 1] === "'" ? word : (MISSING_APOSTROPHES[word] ?? word)
  );
  for (const [pattern, replacement] of CONTRACTIONS) clean = clean.replace(pattern, replacement);
  return clean.match(/[a-z0-9]+(?:'[a-z]+)*/g) ?? [];
}

export function sameWords(a: string, b: string): boolean {
  // "its" for "it's" is normal in chat, so leftover apostrophes are ignored too.
  const key = (text: string) => toTokens(text).join(' ').replace(/'/g, '');
  return key(a) === key(b);
}

/** For each expected token, whether it also appears in order in what was typed. */
export function matchInOrder(expected: string[], typed: string[]): boolean[] {
  const table = Array.from({ length: expected.length + 1 }, () => new Array<number>(typed.length + 1).fill(0));
  for (let i = expected.length - 1; i >= 0; i -= 1) {
    for (let j = typed.length - 1; j >= 0; j -= 1) {
      table[i][j] =
        expected[i] === typed[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const hit = new Array<boolean>(expected.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < expected.length && j < typed.length) {
    if (expected[i] === typed[j] && table[i][j] === table[i + 1][j + 1] + 1) {
      hit[i] = true;
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
    else j += 1;
  }
  return hit;
}

/** 1 = same words, 0 = nothing in common. */
export function similarity(a: string, b: string): number {
  const first = toTokens(a);
  const second = toTokens(b);
  const longest = Math.max(first.length, second.length);
  return longest ? matchInOrder(first, second).filter(Boolean).length / longest : 1;
}

export interface DictationResult {
  words: { text: string; ok: boolean }[];
  correct: number;
  total: number;
}

/** Compare a typed line with the real one, word by word. Fillers never count against the learner. */
export function checkDictation(line: string, typed: string): DictationResult {
  const shown = line.split(/\s+/).filter(Boolean);
  const perWord = shown.map((word) => toTokens(word));
  const hit = matchInOrder(perWord.flat(), toTokens(typed));

  let at = 0;
  let correct = 0;
  let total = 0;
  const words = shown.map((text, index) => {
    const tokens = perWord[index];
    const heard = tokens.every((_, k) => hit[at + k]);
    at += tokens.length;
    if (tokens.length === 0 || (!heard && tokens.every((token) => FILLERS.has(token)))) return { text, ok: true };
    total += 1;
    if (heard) correct += 1;
    return { text, ok: heard };
  });
  return { words, correct, total };
}

/** "[[It turns out]] the token expired." → the sentence, its blanked version and the missing part. */
export function splitExample(example: string): { full: string; before: string; target: string; after: string } {
  const match = example.match(/^(.*?)\[\[(.+?)\]\](.*)$/);
  if (!match) return { full: example, before: '', target: example, after: '' };
  const [, before, target, after] = match;
  return { full: `${before}${target}${after}`, before, target, after };
}

/** "I [[was working on]] it." → the text around the gaps, the missing words and the whole sentence. */
export function splitGaps(text: string): { parts: string[]; gaps: string[]; full: string } {
  const pieces = text.split(/\[\[(.+?)\]\]/);
  return {
    parts: pieces.filter((_, at) => at % 2 === 0),
    gaps: pieces.filter((_, at) => at % 2 === 1),
    full: pieces.join(''),
  };
}

/** The finished sentence, without the base verbs shown in brackets at the end. */
export function solveDrill(drill: GrammarDrill): string {
  return drill.sentence
    .split('___')
    .map((part, at) => part + (drill.blanks[at]?.[0] ?? ''))
    .join('')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/^./, (first) => first.toUpperCase());
}

export function checkTypedItem(item: DevItem, typed: string): boolean {
  const { target, full } = splitExample(item.example);
  return [target, full, ...(item.alsoAccept ?? [])].some((answer) => sameWords(answer, typed));
}

export function itemUsedIn(item: Pick<DevItem, 'match'>, text: string): boolean {
  return new RegExp(item.match, 'i').test(text.replace(/[’‘]/g, "'"));
}

export function countWords(texts: string[]): number {
  return texts.reduce((sum, text) => sum + (text.trim() ? text.trim().split(/\s+/).length : 0), 0);
}
