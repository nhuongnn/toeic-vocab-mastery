import type { ArticleBlock } from '@/types/dev-english';
import { parseInline, parseMarkdown, type Inline } from './markdown';

/** Turns an article into the parts that a voice reads. Shared by the page and the voice route. */

export type SpokenLanguage = 'en' | 'vi';

export type Gender = 'female' | 'male';

/** The accents to choose from, the usual one first. `code` is for services that know a language only by its country. */
export const ACCENTS = {
  vi: [
    { id: 'north', label: 'Miền Bắc', code: 'vi-VN' },
    { id: 'central', label: 'Miền Trung (thử nghiệm)', code: 'vi-VN' },
    { id: 'south', label: 'Miền Nam', code: 'vi-VN' },
  ],
  en: [
    { id: 'us', label: 'Anh Mỹ', code: 'en-US' },
    { id: 'gb', label: 'Anh Anh', code: 'en-GB' },
    { id: 'au', label: 'Anh Úc', code: 'en-AU' },
    { id: 'in', label: 'Anh Ấn', code: 'en-IN' },
  ],
} as const satisfies Record<SpokenLanguage, readonly { id: string; label: string; code: string }[]>;
export type Accent = (typeof ACCENTS)[SpokenLanguage][number]['id'];

export interface VoiceOption {
  /** Such as "south-male". */
  id: `${Accent}-${Gender}`;
  accent: Accent;
  gender: Gender;
  label: string;
  code: string;
}

const listVoices = (lang: SpokenLanguage): VoiceOption[] =>
  ACCENTS[lang].flatMap(({ id, label, code }) =>
    (['female', 'male'] as const).map((gender) => ({ id: `${id}-${gender}` as const, accent: id, gender, label: `${label} · ${gender === 'female' ? 'Nữ' : 'Nam'}`, code }))
  );
export const VOICES: Record<SpokenLanguage, VoiceOption[]> = { vi: listVoices('vi'), en: listVoices('en') };

/** The voice with this id, or the usual one. */
export const findVoiceOption = (lang: SpokenLanguage, id: unknown): VoiceOption => VOICES[lang].find((voice) => voice.id === id) ?? VOICES[lang][0];

export interface SpokenPart {
  lang: SpokenLanguage;
  text: string;
  /** The blocks it comes from, in order, with the place in `text` where each one starts. */
  blocks: { at: number; from: number }[];
}

/** The title is read before the first block. */
export const TITLE = -1;
/** About four minutes. The free plan counts requests, not letters: ten a day for the better voice. */
const PART_LETTERS = 3500;
export const MAX_SPOKEN_LETTERS = 4000;

const plain = (parts: Inline[]): string => parts.map((part) => ('children' in part ? plain(part.children) : part.text)).join('');

/** Without the signs that only make sense to the eye. */
const clean = (text: string) =>
  plain(parseInline(text))
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\^\d+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Ends like a sentence, so that the voice makes a pause after headings and list entries. */
const close = (text: string) => (!text || /[.!?…:;]["”’)]*$/.test(text) ? text : `${text}.`);

/** Code is left out: heard aloud it says nothing. */
export function toSpoken(markdown: string): string {
  return parseMarkdown(markdown)
    .flatMap((part) => {
      if (part.type === 'code') return [];
      if (part.type === 'list') return part.items.map(({ sign, text }) => close(`${sign === '•' ? '' : `${sign} `}${clean(text)}`));
      if (part.type === 'table') return part.rows.map((cells) => close(cells.map(clean).filter(Boolean).join(', ')));
      return [close(clean(part.text))];
    })
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
    .join('\n');
}

export const splitSentences = (text: string, lang: SpokenLanguage) =>
  [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text)].map(({ segment }) => segment);

/** Pieces of at most `most` letters, cut between sentences, or between words when one sentence is longer. */
export function cut(text: string, lang: SpokenLanguage, most: number): string[] {
  if (text.length <= most) return [text];
  const pieces: string[] = [];
  let piece = '';
  for (const sentence of splitSentences(text, lang)) {
    for (const bit of sentence.length > most ? sentence.split(/(?<=\s)/) : [sentence]) {
      if (piece && piece.length + bit.length > most) {
        pieces.push(piece);
        piece = '';
      }
      // A "word" this long is data, not language.
      piece += bit.slice(0, most);
    }
  }
  return [...pieces, piece].filter((each) => each.trim());
}

/** `translation` is given for the Vietnamese view. What it lacks is read in English. */
export function toParts({ title, blocks, lang, translation }: { title: string; blocks: ArticleBlock[]; lang: SpokenLanguage; translation?: Record<string, string> }): SpokenPart[] {
  const parts: SpokenPart[] = [];
  const add = (at: number, markdown: string) => {
    const translated = translation?.[markdown];
    const own = translation && !translated ? 'en' : lang;
    for (const text of cut(toSpoken(translated ?? markdown), own, PART_LETTERS)) {
      const last = parts.at(-1);
      if (last?.lang === own && last.text.length + 2 + text.length <= PART_LETTERS) {
        last.blocks.push({ at, from: last.text.length + 2 });
        last.text += `\n\n${text}`;
      } else parts.push({ lang: own, text, blocks: [{ at, from: 0 }] });
    }
  };
  if (title) add(TITLE, title);
  blocks.forEach((block, at) => block.type === 'text' && add(at, block.md));
  return parts;
}

/** The block that this letter of the part belongs to. */
export const blockAt = ({ blocks }: SpokenPart, letter: number): number => (blocks.findLast(({ from }) => from <= letter + 0.5) ?? blocks[0]).at;

/** Where the block starts, or the next one that is read. */
export function findBlock(parts: SpokenPart[], at: number): { part: number; letter: number } | null {
  for (const [part, { blocks }] of parts.entries()) {
    const found = blocks.find((block) => block.at >= at);
    if (found) return { part, letter: found.from };
  }
  return null;
}

/** The part without what comes before the letter. */
export const dropBefore = ({ lang, text, blocks }: SpokenPart, letter: number): SpokenPart => ({
  lang,
  text: text.slice(letter),
  blocks: blocks.filter(({ from }) => from >= letter).map(({ at, from }) => ({ at, from: from - letter })),
});

/** Every block that is read, once and in order. */
export const listBlocks = (parts: SpokenPart[]) => [...new Set(parts.flatMap(({ blocks }) => blocks.map(({ at }) => at)))];

export function readVoiceRequest(body: unknown): { lang: SpokenLanguage; text: string; voice: VoiceOption; isContinued: boolean } | null {
  const { lang, text, voice, isContinued } = (body ?? {}) as Record<string, unknown>;
  if ((lang !== 'en' && lang !== 'vi') || typeof text !== 'string' || !text.trim() || text.length > MAX_SPOKEN_LETTERS) return null;
  return { lang, text: text.trim(), voice: findVoiceOption(lang, voice), isContinued: isContinued === true };
}
