import type { Cue } from '../video/transcript';

/** Whisper sometimes skips half a minute of speech. What is left is a long time without words, which is heard again on its own. */

export interface Gap {
  /** Seconds, like the times of the words. */
  from: number;
  to: number;
}

/** People hardly ever pause this long in a podcast. */
const MIN_GAP_SECONDS = 5;
/** Music and silence can make Whisper invent a few words. Real speech has two or three a second. */
const MIN_WORDS_A_SECOND = 1;
/** So many words in a row must be the same to know that both tell of the same moment. */
const SAME_WORDS = 3;
const SEARCHED_WORDS = 15;
const MAX_SHIFT_SECONDS = 4;

/** The longest ones, in order. */
export function findGaps(words: Cue[], seconds: number, max: number): Gap[] {
  const gaps: Gap[] = [];
  let from = 0;
  for (const { start, end } of [...words, { start: seconds, end: seconds }]) {
    if (start - from > MIN_GAP_SECONDS) gaps.push({ from, to: start });
    from = Math.max(from, end);
  }
  return gaps
    .sort((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, max)
    .sort((a, b) => a.from - b.from);
}

const plain = (cue?: Cue) => cue?.text.toLowerCase().replace(/[^a-z0-9']/g, '') ?? '';

/**
 * Puts the words heard again into a gap. They go on a little behind it: the first words after a gap often have wrong
 * times, so the old ones are taken up again where both say the same.
 */
export function fillGap(words: Cue[], heard: Cue[], { from, to }: Gap): Cue[] {
  const middle = ({ start, end }: Cue) => (start + end) / 2;
  const found = heard.filter((word) => middle(word) > from);
  const inside = found.filter((word) => middle(word) < to);
  if (inside.length < (to - from) * MIN_WORDS_A_SECOND) return words;
  const split = words.findIndex(({ start }) => start >= to);
  const before = split < 0 ? words : words.slice(0, split);
  const after = split < 0 ? [] : words.slice(split);
  for (let at = 0; at < Math.min(SEARCHED_WORDS, after.length - SAME_WORDS + 1); at++) {
    const same = found.findIndex(
      (word, index) =>
        Math.abs(word.start - after[at].start) < MAX_SHIFT_SECONDS &&
        Array.from({ length: SAME_WORDS }, (_, next) => plain(after[at + next])).every((text, next) => text && text === plain(found[index + next]))
    );
    if (same >= 0) return [...before, ...found.slice(0, same), ...after.slice(at)];
  }
  return [...before, ...inside, ...after];
}
