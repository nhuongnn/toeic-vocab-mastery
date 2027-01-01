import type { StudyPlace, VideoLine } from '@/types/dev-english';
import type { LexiconEntry } from '@/data/dev-english/lexicon';
import { splitSentences } from '../blog/speech';

/** Finds the entries of the list in one video or article, with a real sentence for each. */

export interface UsageExample extends StudyPlace {
  /** Seconds from the start of the video. */
  start?: number;
}

export interface Usage {
  /** How often each entry occurs, by its id. Those that do not occur are left out. */
  counts: Record<string, number>;
  examples: Record<string, UsageExample>;
}

export interface SourceSentence {
  text: string;
  start?: number;
}

/** Shorter sentences show no context. Longer ones are hard to take in. */
const MIN_WORDS = 7;
const MAX_WORDS = 32;
/** The database keeps no original text of articles, so only a few sentences of each are quoted. */
export const MAX_ARTICLE_EXAMPLES = 12;

/** Some patterns begin with an apostrophe or a comma, where there is no word boundary. */
export const compileEntry = (match: string) => new RegExp(`(?:(?<![\\w'-])|(?=[',]))(?:${match})(?![\\w-])`, 'gi');

/** Keeps the length, so that places found here are right in the original as well. */
const straighten = (text: string) => text.replace(/[’‘`]/g, "'").replace(/[\n\t\u00a0]/g, ' ');

const SENTENCE_END = /[.?!]["'”’)]*$/;
/** Captions in which fewer lines end a sentence have no real punctuation. */
const MIN_ENDED = 0.3;

/** Captions are cut to fit the screen, so lines are joined until the sentence ends, as long as it does not get too long. */
export function fromLines(lines: VideoLine[]): SourceSentence[] {
  const isPunctuated = lines.filter(({ text }) => SENTENCE_END.test(text)).length >= lines.length * MIN_ENDED;
  const sentences: SourceSentence[] = [];
  let isOpen = false;
  for (const { text, start } of lines) {
    const last = sentences[sentences.length - 1];
    if (isOpen && `${last.text} ${text}`.split(/\s+/).length <= MAX_WORDS) last.text += ` ${text}`;
    else sentences.push({ text, start });
    isOpen = isPunctuated && !SENTENCE_END.test(text);
  }
  return sentences;
}

export const fromArticle = (text: string): SourceSentence[] => splitSentences(text, 'en').map((sentence) => ({ text: sentence.trim() })).filter(({ text: sentence }) => sentence !== '');

/** Complete sentences first, then those of a comfortable length. */
function rate(text: string): number {
  const words = text.split(/\s+/).length;
  if (words < MIN_WORDS || words > MAX_WORDS) return -1;
  return (/^["“]?[A-Z]/.test(text) ? 2 : 0) + (/[.?!]["”]?$/.test(text) ? 2 : 0) + (words >= 9 && words <= 22 ? 1 : 0);
}

const BEST = 5;

export function findUsage(entries: LexiconEntry[], sentences: SourceSentence[]): Usage {
  const usage: Usage = { counts: {}, examples: {} };
  // One search through the whole text is many times faster than one for each sentence. No pattern crosses a line break.
  const starts: number[] = [];
  let length = 0;
  for (const { text } of sentences) {
    starts.push(length);
    length += text.length + 1;
  }
  const whole = sentences.map(({ text }) => straighten(text)).join('\n');
  const rates = sentences.map(({ text }) => rate(text));
  for (const { id, match } of entries) {
    let count = 0;
    let best = -1;
    let at = 0;
    for (const found of whole.matchAll(compileEntry(match))) {
      if (!found[0] || found[0].includes('\n')) continue;
      count++;
      if (best === BEST) continue;
      while (at + 1 < starts.length && starts[at + 1] <= found.index) at++;
      const { text, start } = sentences[at];
      const from = found.index - starts[at];
      const to = from + found[0].length;
      // Nothing after it, not even a full stop: the sentence was cut off right there.
      if (rates[at] <= best || to === text.length) continue;
      best = rates[at];
      usage.examples[id] = { before: text.slice(0, from), target: text.slice(from, to), after: text.slice(to), ...(start !== undefined && { start }) };
    }
    if (count > 0) usage.counts[id] = count;
  }
  return usage;
}

function hash(text: string): number {
  let value = 2166136261;
  for (let at = 0; at < text.length; at++) value = Math.imul(value ^ text.charCodeAt(at), 16777619);
  return value >>> 0;
}

/** Keeps a few examples of an article, other entries for each article, so that together they cover the list. */
export function limitExamples(usage: Usage, seed: string, most = MAX_ARTICLE_EXAMPLES): Usage {
  const kept = Object.entries(usage.examples)
    .sort(([a], [b]) => hash(seed + a) - hash(seed + b))
    .slice(0, most);
  return { ...usage, examples: Object.fromEntries(kept) };
}

/** Changes when an entry is added or its pattern is changed: sources read with another one are read again. */
export const getListVersion = (entries: LexiconEntry[]) => hash(entries.map(({ id, match }) => `${id}:${match}`).sort().join('\n')).toString(36);
