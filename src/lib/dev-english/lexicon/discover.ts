import type { StudyItem } from '@/types/dev-english';
import { toEntryId, type LexiconEntry } from '@/data/dev-english/lexicon';
import { toSource } from '../blog/study';
import { getMinSources } from './rank';
import { compileEntry, type SourceSentence } from './usage';

/** Finds what comes back often and is not in the list yet. The app counts, and AI then says what is worth learning. */

export interface Candidate {
  text: string;
  /** In how many videos it is said. */
  sources: number;
  example: string;
}

const toSet = (words: string) => new Set(words.split(/\s+/));
const PREPOSITIONS = toSet('to of in on at for with from by as into about out up down off over through');
/** A group that begins or ends with one of these is cut off in the middle. */
const LOOSE = toSet(
  `a an the this that these those i you we they he she it my your our their its his her is are was were be been am and or but if
  so not do does did have has had will would can could should may might just um uh like very really what which who where when how
  why all some any one two three us me them then than now here there also going because more most much other every each no
  only own same such okay yeah right well actually basically got get thing things lot bunch gonna`
);
const isLoose = (word: string) => LOOSE.has(word) || word.includes("'");

const MIN_AUTHORS = 3;
const MIN_WORD_LETTERS = 5;
const MAX_WORDS = 4;
/** Single words are mostly technical terms or known to everyone. */
const MAX_SINGLE = 40;

const isWhole = (words: string[]) => {
  const [first, last] = [words[0], words[words.length - 1]];
  if (words.length === 1) return first.length >= MIN_WORD_LETTERS && !isLoose(first) && !PREPOSITIONS.has(first);
  if (isLoose(first) || (isLoose(last) && !PREPOSITIONS.has(last))) return false;
  return words.some((word) => !isLoose(word) && !PREPOSITIONS.has(word));
};

/** Whether the list already teaches it, on its own or as a part of it. */
export const isKnown = (entries: LexiconEntry[], text: string) => {
  const isWord = !text.includes(' ');
  return entries.some(
    ({ kind, title, match }) => kind !== 'grammar' && (kind === 'word') === isWord && (compileEntry(match).test(text) || ` ${title.toLowerCase()} `.includes(` ${text} `))
  );
};

export function listCandidates(sources: { author: string; sentences: SourceSentence[] }[], entries: LexiconEntry[], offered: Set<string>, most: number): Candidate[] {
  const groups = new Map<string, { count: number; authors: Set<string>; example: string; last: number }>();
  sources.forEach(({ author, sentences }, at) => {
    for (const { text } of sentences) {
      for (const part of text.toLowerCase().replace(/[’‘`]/g, "'").split(/[^a-z' -]+/)) {
        const words = part.split(' ').filter(Boolean);
        for (let from = 0; from < words.length; from++) {
          for (let size = 1; size <= MAX_WORDS && from + size <= words.length; size++) {
            const chosen = words.slice(from, from + size);
            if (!isWhole(chosen)) continue;
            const key = chosen.join(' ');
            const group = groups.get(key);
            if (!group) groups.set(key, { count: 1, authors: new Set([author]), example: text, last: at });
            else if (group.last !== at) {
              group.count++;
              group.authors.add(author);
              group.last = at;
            }
          }
        }
      }
    }
  });
  const least = getMinSources(sources.length);
  const common = [...groups].filter(([, { count, authors }]) => count >= least && authors.size >= MIN_AUTHORS).sort(([, a], [, b]) => b.count - a.count);
  const found: Candidate[] = [];
  let single = 0;
  for (const [text, { count, example }] of common) {
    if (found.length >= most) break;
    if (offered.has(text) || isKnown(entries, text)) continue;
    if (!text.includes(' ') && ++single > MAX_SINGLE) continue;
    found.push({ text, sources: count, example: example.slice(0, 200) });
  }
  return found;
}

const MAX_TITLE = 60;
const MAX_TEXT = 400;

/** Entries made of what AI wrote, without those the list has. Grammar is left out: its names differ each time. */
export function toEntries(items: StudyItem[], entries: LexiconEntry[]): LexiconEntry[] {
  const added: LexiconEntry[] = [];
  for (const { kind, title, meaningVi, useVi, found } of items) {
    const match = toSource(found);
    const id = toEntryId(kind, title);
    if (kind === 'grammar' || !match || !id.slice(kind.length + 1) || title.length > MAX_TITLE || meaningVi.length > MAX_TEXT || useVi.length > MAX_TEXT) continue;
    const all = [...entries, ...added];
    if (all.some((entry) => entry.id === id) || found.some((piece) => isKnown(all, piece))) continue;
    added.push({ id, kind, title, meaningVi, useVi, match });
  }
  return added;
}
