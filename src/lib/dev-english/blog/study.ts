import type { ArticleBlock, StudyItem, StudyKind, StudyPlace } from '@/types/dev-english';
import { splitSentences, toSpoken } from './speech';

/** The English worth learning from an article. The AI chooses it, and here it is looked up in the article. */

export const STUDY_KINDS: StudyKind[] = ['word', 'phrase', 'pattern', 'grammar'];
/** One place shows that a phrase is real. Words and grammar are only worth it when they come back. */
const MIN_PLACES: Record<StudyKind, number> = { word: 2, phrase: 1, pattern: 1, grammar: 2 };
const MAX_FOUND = 12;
/** Longer pieces are sentences, which do not show what the item is. */
const MAX_FOUND_WORDS = 12;
/** Letters that "..." may stand for. */
const MAX_BETWEEN = 80;
const MAX_EXAMPLES = 3;

export interface LocatedItem extends StudyItem {
  /** One for each time it occurs, in the order of the article. */
  places: StudyPlace[];
}

/** The article without code and Markdown signs. */
export const toStudyText = (blocks: ArticleBlock[]) =>
  blocks.map((block) => (block.type === 'text' ? toSpoken(block.md) : '')).filter(Boolean).join('\n\n');

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

const MAX_REPEATED = 250;
/** The same for "ensure", "ensured" and "ensuring", and for "rely" and "relies". */
const toStem = (word: string) => word.replace(/(?:ies|ied)$/, 'y').replace(/(?:ing|ed|es|s|e)$/, '');

/** Words that occur at least twice, forms of one word together, such as "ensure, ensuring". The AI cannot count, so it chooses from these. */
export function listRepeated(text: string): string[] {
  const families = new Map<string, { forms: Set<string>; count: number }>();
  for (const [word] of text.toLowerCase().matchAll(/(?<![\p{L}\p{N}-])[a-z]{4,}(?![\p{L}\p{N}-])/gu)) {
    const stem = toStem(word);
    const family = families.get(stem) ?? { forms: new Set(), count: 0 };
    family.forms.add(word);
    family.count++;
    families.set(stem, family);
  }
  return [...families.values()]
    .filter(({ count }) => count >= MIN_PLACES.word)
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_REPEATED)
    .map(({ forms }) => [...forms].join(', '));
}

/** The AI answers with one list for each kind. In a single list it stops after a few items. */
export const STUDY_LISTS = { word: 'words', phrase: 'phrases', pattern: 'patterns', grammar: 'grammar' } as const satisfies Record<StudyKind, string>;

export function readStudyItems(value: unknown): StudyItem[] {
  const lists = (value ?? {}) as Record<string, unknown>;
  const seen = new Set<string>();
  return STUDY_KINDS.flatMap((kind) => {
    const rows = lists[STUDY_LISTS[kind]];
    if (!Array.isArray(rows)) return [];
    return rows.flatMap((row: Partial<Record<keyof StudyItem, unknown>> | null): StudyItem[] => {
      if (!row || !isText(row.title) || !isText(row.meaningVi) || !isText(row.useVi) || !Array.isArray(row.found)) return [];
      const title = row.title.trim();
      if (seen.has(title.toLowerCase())) return [];
      seen.add(title.toLowerCase());
      const found = row.found.filter(isText).map((piece) => piece.trim()).filter((piece) => piece.split(/\s+/).length <= MAX_FOUND_WORDS);
      return [{ kind, title, meaningVi: row.meaningVi.trim(), useVi: row.useVi.trim(), found: found.slice(0, MAX_FOUND) }];
    });
  });
}

/** Finds whole words only, whatever the capitals, spaces and kind of apostrophe. */
const toPattern = (found: string[]): RegExp | null => {
  const source = toSource(found);
  return source ? new RegExp(`(?<![\\p{L}\\p{N}-])(?:${source})(?![\\p{L}\\p{N}-])`, 'giu') : null;
};

/** Regex source for the pieces, in which "..." stands for a longer stretch. Empty when there is nothing to find. */
export function toSource(found: string[]): string {
  return found
    .map((piece) => piece.split(/\s*(?:\.{3}|…)\s*/).filter((part) => /[\p{L}\p{N}]/u.test(part)))
    .filter((parts) => parts.length > 0)
    .map((parts) =>
      parts
        .map((part) => part.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’‘]/g, "['’‘]").replace(/\s+/g, '\\s+'))
        .join(`(?![\\p{L}\\p{N}]).{1,${MAX_BETWEEN}}?(?<![\\p{L}\\p{N}])`)
    )
    // The longest first, or "roll" would win over "roll out".
    .sort((a, b) => b.length - a.length)
    .join('|');
}

/** The items that really are in the article, the most repeated first within each kind. */
export function locateItems(items: StudyItem[], text: string): LocatedItem[] {
  const sentences = splitSentences(text, 'en').map((sentence) => sentence.trim()).filter(Boolean);
  return items
    .map((item) => {
      const pattern = toPattern(item.found);
      const places = pattern
        ? sentences.flatMap((sentence) =>
            [...sentence.matchAll(pattern)].map(({ 0: target, index }) => ({ before: sentence.slice(0, index), target, after: sentence.slice(index + target.length) }))
          )
        : [];
      return { ...item, places };
    })
    .filter(({ kind, places }) => places.length >= MIN_PLACES[kind])
    .sort((a, b) => STUDY_KINDS.indexOf(a.kind) - STUDY_KINDS.indexOf(b.kind) || b.places.length - a.places.length);
}

/** One example for each sentence, and first those that show another form. */
function chooseExamples(places: StudyPlace[]): StudyPlace[] {
  const sentences = new Set<string>();
  const once = places.filter(({ before, target, after }) => {
    const sentence = before + target + after;
    return !sentences.has(sentence) && sentences.add(sentence);
  });
  const forms = new Set<string>();
  const fresh = once.filter(({ target }) => !forms.has(target.toLowerCase()) && forms.add(target.toLowerCase()));
  return [...fresh, ...once.filter((place) => !fresh.includes(place))].slice(0, MAX_EXAMPLES);
}

export type ShownItem = StudyItem & Required<Pick<StudyItem, 'count' | 'examples'>>;

/** Keeps the number of places and a few of them. */
export const withExamples = (items: LocatedItem[]): ShownItem[] =>
  items.map(({ places, ...item }) => ({ ...item, count: places.length, examples: chooseExamples(places) }));
