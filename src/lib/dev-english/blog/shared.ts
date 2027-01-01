import type { ArticleBlock, BlogArticle, StudyItem, Summary, TranslatedArticle } from '@/types/dev-english';
import { toText } from './blocks';
import { toStudyText } from './study';

/**
 * What the database keeps of an article, for all learners: its address and what the AI wrote, never the
 * original text. Hashes of the text tell which translation belongs where. They also show that a text sent
 * by a browser is the one the server read from the blog, so nobody can store a translation of something else.
 */

type OutlineBlock = { type: 'text'; key: string } | Exclude<ArticleBlock, { type: 'text' }>;

export interface Outline {
  title: string;
  site: string;
  author: string;
  blocks: OutlineBlock[];
  /** Of the whole article, as it is sent to be summarised. */
  text: string;
  /** Of the whole article, as it is sent to choose the English to learn. */
  study: string;
}

export interface SharedArticle {
  title: string;
  publishedAt: string;
  outline: Outline;
  /** From the key of a text to its Vietnamese. */
  translation: Record<string, string>;
  summary: Summary | null;
  study: StudyItem[] | null;
}

export async function getKey(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Buffer.from(digest).toString('base64url');
}

export async function toOutline({ title, site, author, blocks }: BlogArticle): Promise<Outline> {
  const [titleKey, text, study, ...rest] = await Promise.all([
    getKey(title),
    getKey(toText(blocks)),
    getKey(toStudyText(blocks)),
    ...blocks.map((block) => (block.type === 'text' ? getKey(block.md) : '')),
  ]);
  return { title: titleKey, site, author, text, study, blocks: blocks.map((block, at) => (block.type === 'text' ? { type: 'text', key: rest[at] } : block)) };
}

/** The keys of the texts, in their order. Null when one of them, or the title, is not in the article. */
export async function matchTexts({ outline }: SharedArticle, title: string, texts: string[]): Promise<string[] | null> {
  const known = new Set([outline.title, ...outline.blocks.flatMap((block) => (block.type === 'text' ? [block.key] : []))]);
  const [titleKey, ...keys] = await Promise.all([title, ...texts].map(getKey));
  return titleKey === outline.title && keys.every((key) => known.has(key)) ? keys : null;
}

/** Whether this is the whole article, as it is sent for a summary or for the English to learn. */
export async function isWhole({ outline }: SharedArticle, kind: 'text' | 'study', title: string, text: string): Promise<boolean> {
  return (await getKey(title)) === outline.title && (await getKey(text)) === outline[kind];
}

const MISSING = '*[Đoạn này chưa được dịch]*';

/** The article without its original, for when the blog does not answer. Null when the AI has written nothing about it. */
export function toTranslated(url: string, { title, publishedAt, outline, translation, summary, study }: SharedArticle): TranslatedArticle | null {
  const isTranslated = outline.blocks.some((block) => block.type === 'text' && translation[block.key]);
  if (!isTranslated && !summary && !study) return null;
  const blocks = outline.blocks.map((block): ArticleBlock => (block.type === 'text' ? { type: 'text', md: translation[block.key] ?? MISSING } : block));
  return {
    article: {
      url,
      title: translation[outline.title] ?? title,
      site: outline.site,
      author: outline.author,
      publishedAt,
      blocks: isTranslated ? blocks : [],
    },
    summary: summary ?? undefined,
    study: study ?? undefined,
  };
}
