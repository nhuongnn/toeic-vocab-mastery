import type { VideoLine } from '@/types/dev-english';
import { spokenGrammar, spokenPhrases, type SpokenGrammar } from '@/data/dev-english/video-patterns';
import { devItems } from '@/data/dev-english';
import { splitWords } from './notes';

/** What a video uses again and again: phrases, grammar and words worth keeping. */

/** One place where something is said: words `from` up to, not including, `to` of a line. */
export interface Occurrence {
  line: number;
  from: number;
  to: number;
}

export interface FoundPhrase {
  text: string;
  /** Missing for phrases found by counting: nobody has written a meaning for them. */
  meaningVi?: string;
  useWhenVi?: string;
  found: Occurrence[];
}

export interface FoundGrammar extends SpokenGrammar {
  found: Occurrence[];
}

function normalize(text: string): string {
  return text.replace(/[’‘`]/g, "'");
}

/** The words of a line that a pattern covers. A pattern may begin inside a word, such as the 're of "we're". */
function findInLine(pattern: RegExp, text: string, line: number): Occurrence[] {
  const words = splitWords(text);
  const joined = normalize(words.join(' '));
  return [...joined.matchAll(pattern)].map((match) => {
    const before = joined.slice(0, match.index);
    const from = before === '' ? 0 : before.split(' ').length - 1;
    return { line, from, to: from + (joined.slice(before.lastIndexOf(' ') + 1, match.index) + match[0]).split(' ').length };
  });
}

/** Word boundaries, except before a pattern that starts with an apostrophe or a comma. */
function compile(source: string): RegExp {
  return new RegExp(`(?:\\b|(?=[',]))(?:${source})(?!\\w)`, 'gi');
}

const PHRASES = [
  ...spokenPhrases,
  ...devItems.filter((item) => !spokenPhrases.some(({ text }) => text.toLowerCase() === item.text.toLowerCase())),
].map(({ text, match, meaningVi, useWhenVi }) => ({ text, meaningVi, useWhenVi, pattern: new RegExp(`(?:${match})(?!\\w)`, 'gi') }));
const GRAMMAR = spokenGrammar.map((entry) => ({ entry, pattern: compile(entry.match) }));

function search(lines: VideoLine[], pattern: RegExp): Occurrence[] {
  return lines.flatMap(({ text }, index) =>
    findInLine(pattern, text, index).filter(({ from, to }) => to > from)
  );
}

const byCount = (a: { found: unknown[] }, b: { found: unknown[] }) => b.found.length - a.found.length;

export function findPhrases(lines: VideoLine[]): FoundPhrase[] {
  const taken = new Set<string>();
  return PHRASES.map(({ pattern, ...phrase }) => {
    // "makes sense" and "that makes sense" are the same words said once: list them once.
    const found = search(lines, pattern).filter(({ line, to }) => !taken.has(`${line}:${to}`));
    found.forEach(({ line, to }) => taken.add(`${line}:${to}`));
    return { ...phrase, found };
  })
    .filter(({ found }) => found.length > 0)
    .sort(byCount);
}

export function findGrammar(lines: VideoLine[]): FoundGrammar[] {
  return GRAMMAR.map(({ entry, pattern }) => ({ ...entry, found: search(lines, pattern) }))
    .filter(({ found }) => found.length > 0)
    .sort(byCount);
}

/** Words every learner at this level knows. They never make a phrase or a word worth saving by themselves. */
const COMMON = new Set(
  `a able about above actually after again ago all almost already also always am an and another any anybody anyone anything
  are around as ask at away back bad basically be because been before being best better between big both but by call called
  came can cannot change come comes could course day days did different do does doing done down each easy either else end
  enough even ever every everyone everything example fact far few find fine first for four from get gets getting give
  gives go goes going gone gonna good got great guys had happen happens hard has have having he hello help her here hey
  hi high him his home hope how i if important in inside into is it its itself just keep kind know last later least left
  less let lets like line little long look looking looks lot lots made main make makes making many may maybe me mean means
  might more most much must my name need needs never new next nice no not nothing now number of off oh ok okay old on once
  one ones only open or order other others our out over own part people person place point pretty probably problem put
  question quite read ready real really right run running said same saw say saying says second see seen set she should show
  show side similar simple since small so some somebody someone something sometimes soon start started still stop stuff
  such sure take takes talk talking tell than thank thanks that the their them then there these they thing things think
  this those though thought three through time times to today together too top tried true try trying turn two type under
  until up us use used user users uses using very video videos wait want wanted wants was watch watching way ways we week
  well went were what whatever when where whether which while who whole why will with within without word work working
  works world would write wrong yeah year years yes yesterday yet you your yourself um uh ah gotta wanna hundred
  thousand million five six seven eight nine ten bit subscribe channel click button welcome`.split(/\s+/)
);

function toKey(word: string): string {
  return normalize(word).toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

function isCommon(key: string): boolean {
  return COMMON.has(key) || COMMON.has(key.replace(/('s|'m|'re|'ve|'ll|'d|n't)$/, '')) || /n't$/.test(key);
}

const MIN_REPEATS = 3;
const MAX_WORDS_IN_PHRASE = 4;

/** Names in the middle of a sentence are capitalised almost every time they are said. */
function isName(lines: VideoLine[], found: Occurrence[]): boolean {
  const inside = found.filter(({ from }) => from > 0);
  const capital = inside.filter(({ line, from }) => /^[^a-z]*[A-Z]/.test(splitWords(lines[line].text)[from]));
  return inside.length === 0 || capital.length > inside.length / 2;
}

/**
 * Words and groups of words said at least three times that are not in the prepared list.
 * Shorter groups that only occur inside a longer one are left out.
 */
export function findRepeated(lines: VideoLine[], known: FoundPhrase[]): FoundPhrase[] {
  const groups = new Map<string, Occurrence[]>();
  lines.forEach(({ text }, line) => {
    const words = splitWords(text);
    const keys = words.map(toKey);
    for (let from = 0; from < words.length; from += 1) {
      for (let size = 1; size <= MAX_WORDS_IN_PHRASE && from + size <= words.length; size += 1) {
        const last = from + size - 1;
        if (!/^[a-z][a-z'-]*$/.test(keys[last])) break;
        // A comma or full stop ends the group.
        const inside = isCommon(keys[from]) || isCommon(keys[last]);
        if (!inside && (size > 1 || keys[from].length > 3)) {
          const key = keys.slice(from, last + 1).join(' ');
          const found = groups.get(key);
          if (found) found.push({ line, from, to: last + 1 });
          else groups.set(key, [{ line, from, to: last + 1 }]);
        }
        if (/[.,?!;:]$/.test(words[last])) break;
      }
    }
  });
  const covered = new Set(known.flatMap(({ found }) => found.flatMap(({ line, from, to }) => Array.from({ length: to - from }, (_, at) => `${line}:${from + at}`))));
  const kept: FoundPhrase[] = [];
  const candidates = [...groups]
    .filter(([, found]) => found.length >= MIN_REPEATS && !isName(lines, found))
    .sort(([a], [b]) => b.split(' ').length - a.split(' ').length);
  for (const [text, found] of candidates) {
    const isInside = kept.some((longer) => ` ${longer.text} `.includes(` ${text} `) && longer.found.length >= found.length * 0.6);
    const isKnown = found.filter(({ line, from }) => covered.has(`${line}:${from}`)).length > found.length / 2;
    if (!isInside && !isKnown) kept.push({ text, found });
  }
  return kept.sort(byCount);
}
