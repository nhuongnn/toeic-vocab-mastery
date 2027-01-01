import type { StudyKind } from '@/types/dev-english';
import type { LexiconEntry } from '@/data/dev-english/lexicon';
import type { UsageExample } from './usage';

/** Which entries are shown, in what order, and with which examples. Shared by the server and the page. */

export interface SourceCounts {
  /** "video" or "blog". */
  kind: SourceKind;
  author: string;
  counts: Record<string, number>;
}

export type SourceKind = 'video' | 'blog';

export interface ShownEntry {
  id: string;
  kind: StudyKind;
  title: string;
  meaningVi: string;
  useVi: string;
  /** In how many videos and articles it occurs. */
  videos: number;
  blogs: number;
  /** When the daily job added it. Missing for those of the starting list. */
  addedAt?: string;
}

export interface LexiconAnswer {
  items: ShownEntry[];
  videos: number;
  blogs: number;
  /** When the newest source was read. Empty when there is none. */
  updatedAt: string;
}

export interface LexiconExample extends UsageExample {
  kind: SourceKind;
  title: string;
  author: string;
  url: string;
  /** For articles: the blog they are from. */
  blogId: string;
  publishedAt: string;
}

/** "Comes back often": in at least this share of the sources, and never only with one speaker or blog. */
const MIN_SHARE = 0.04;
const MIN_SOURCES = 3;
const MIN_AUTHORS = 2;

export const getMinSources = (sources: number) => Math.max(MIN_SOURCES, Math.ceil(sources * MIN_SHARE));

/** The entries that come back often enough, the most widespread first. */
export function rankEntries(entries: (LexiconEntry & { addedAt?: string })[], sources: SourceCounts[]): ShownEntry[] {
  const least = getMinSources(sources.length);
  return entries
    .map(({ id, kind, title, meaningVi, useVi, addedAt }) => {
      const using = sources.filter(({ counts }) => counts[id] > 0);
      const videos = using.filter((source) => source.kind === 'video').length;
      return { authors: new Set(using.map(({ author }) => author)).size, shown: { id, kind, title, meaningVi, useVi, videos, blogs: using.length - videos, ...(addedAt && { addedAt }) } };
    })
    .filter(({ authors, shown }) => authors >= MIN_AUTHORS && shown.videos + shown.blogs >= least)
    .map(({ shown }) => shown)
    .sort((a, b) => b.videos + b.blogs - a.videos - a.blogs || a.title.localeCompare(b.title));
}

const MAX_EXAMPLES = 6;
const MAX_FROM_AUTHOR = 2;

/** The newest ones, from different people, and half of them from articles when there are that many. */
export function pickExamples(examples: LexiconExample[]): LexiconExample[] {
  const perAuthor = new Map<string, number>();
  const varied = [...examples]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter(({ author }) => {
      const count = (perAuthor.get(author) ?? 0) + 1;
      perAuthor.set(author, count);
      return count <= MAX_FROM_AUTHOR;
    });
  const [videos, blogs] = [varied.filter(({ kind }) => kind === 'video'), varied.filter(({ kind }) => kind === 'blog')];
  const ofBlogs = Math.min(blogs.length, Math.max(MAX_EXAMPLES / 2, MAX_EXAMPLES - videos.length));
  const ofVideos = Math.min(videos.length, MAX_EXAMPLES - ofBlogs);
  return Array.from({ length: Math.max(ofBlogs, ofVideos) }, (_, at) => [videos.slice(0, ofVideos)[at], blogs.slice(0, ofBlogs)[at]]).flat().filter(Boolean);
}
