import type { VideoLine } from '@/types/dev-english';
import { WEAK_WORDS } from '../gaps';

const MAX_LINES = 5;

/** How much a word is worth training: it is swallowed in fast speech, or carries a quiet ending. */
function getWeight(word: string): number {
  const text = word.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z']/g, '');
  if (WEAK_WORDS[text]) return 2;
  if (/('s|'m|'re|'ve|'ll|'d|n't)$/.test(text)) return 2;
  if (/[^e]ed$/.test(text) && text.length > 4) return 2;
  return 0;
}

const PLAIN_WORD = /^[A-Za-z]+(?:['’][a-z]+)?$/;

/** Two or three neighbouring words with the most swallowed sounds, or null when the line has none. */
function findGap(words: string[]): { from: number; to: number; score: number } | null {
  let best: { from: number; to: number; score: number } | null = null;
  for (let from = 1; from < words.length - 1; from += 1) {
    for (let size = 2; size <= 3; size += 1) {
      const to = from + size;
      if (to > words.length) continue;
      const chosen = words.slice(from, to);
      // Punctuation, numbers and names inside a gap would be guesswork.
      const plain = chosen.every((word, at) => PLAIN_WORD.test(at === size - 1 ? word.replace(/[.,?!;:]$/, '') : word));
      if (!plain || chosen.some((word) => /^[A-Z]/.test(word) && !/^I\b/.test(word))) continue;
      // Nobody should have to type "um" or a word the speaker said twice.
      const around = words.slice(from - 1, to + 1).map((word) => word.toLowerCase());
      if (around.some((word, at) => /^(um|uh),?$/.test(word) || word === around[at - 1])) continue;
      const weights = chosen.map(getWeight);
      // One full word next to the weak ones gives the ear something to hold on to.
      if (!weights.includes(0) || !weights.some(Boolean)) continue;
      const score = weights.reduce((sum, weight) => sum + weight, 0) - size * 0.5;
      if (!best || score > best.score) best = { from, to, score };
    }
  }
  return best;
}

export interface GapLine {
  /** Index in the whole transcript. */
  index: number;
  /** The sentence with the missing words wrapped in [[ ]]. */
  text: string;
}

/** Up to five lines spread over the part, each with one gap on words that are easy to miss. */
export function buildGapLines(lines: VideoLine[], from: number, to: number): GapLine[] {
  const found = lines.slice(from, to).flatMap((line, at) => {
    const words = line.text.split(' ');
    const gap = words.length >= 5 ? findGap(words) : null;
    if (!gap) return [];
    const chosen = words.slice(gap.from, gap.to).join(' ');
    const target = chosen.replace(/[.,?!;:]$/, '');
    const text = [...words.slice(0, gap.from), `[[${target}]]${chosen.slice(target.length)}`, ...words.slice(gap.to)].join(' ');
    return [{ index: from + at, text }];
  });
  if (found.length <= MAX_LINES) return found;
  return Array.from({ length: MAX_LINES }, (_, at) => found[Math.floor((at * found.length) / MAX_LINES)]);
}
