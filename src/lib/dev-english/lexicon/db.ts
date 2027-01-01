import { baseLexicon, type LexiconEntry } from '@/data/dev-english/lexicon';
import { supabaseAdmin } from '@/lib/supabase';
import { pickExamples, rankEntries, type LexiconAnswer, type LexiconExample, type SourceKind } from './rank';
import type { Usage, UsageExample } from './usage';

/** The list and what was found in each source, in the database. Everything here throws when it does not answer. */

export const SOURCES = 'dev_english_lexicon_sources';
const ENTRIES = 'dev_english_lexicon_entries';
const TIMEOUT_MS = 15_000;
/** Supabase gives at most this many rows at a time. */
const ROWS = 1000;

export const getDb = () => {
  if (!supabaseAdmin) throw new Error('no database');
  return supabaseAdmin;
};
export const getSignal = () => AbortSignal.timeout(TIMEOUT_MS);
export const check = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

type Answer = PromiseLike<{ data: unknown; error: { message: string } | null }>;

export async function readAll<T>(ask: (from: number, to: number) => Answer): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await ask(rows.length, rows.length + ROWS - 1);
    check(error);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < ROWS) return rows;
  }
}

export type StoredEntry = LexiconEntry & { addedAt?: string };

/** The starting list with what was added to it. */
export async function readEntries(): Promise<StoredEntry[]> {
  const added = await readAll<StoredEntry>((from, to) =>
    getDb().from(ENTRIES).select('id, kind, title, meaningVi:meaning_vi, useVi:use_vi, match, addedAt:created_at').order('id').range(from, to).abortSignal(getSignal())
  );
  const ids = new Set(baseLexicon.map(({ id }) => id));
  return [...baseLexicon, ...added.filter(({ id }) => !ids.has(id))];
}

export async function addEntries(entries: LexiconEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const rows = entries.map(({ id, kind, title, meaningVi, useVi, match }) => ({ id, kind, title, meaning_vi: meaningVi, use_vi: useVi, match }));
  check((await getDb().from(ENTRIES).upsert(rows, { onConflict: 'id', ignoreDuplicates: true }).abortSignal(getSignal())).error);
}

export interface Source {
  source_id: string;
  kind: SourceKind;
  title: string;
  author: string;
  url: string;
  blog_id: string;
  published_at: string | null;
}

export async function storeUsage(source: Source, usage: Usage, version: string): Promise<void> {
  const now = new Date().toISOString();
  const row = { ...source, ...usage, list_version: version, tries: 0, scanned_at: now, updated_at: now };
  check((await getDb().from(SOURCES).upsert(row).abortSignal(getSignal())).error);
}

/** What was found before stays. */
export async function storeFailure(source: Source, tries: number): Promise<void> {
  check((await getDb().from(SOURCES).upsert({ ...source, tries, updated_at: new Date().toISOString() }).abortSignal(getSignal())).error);
}

export async function readLexicon(): Promise<LexiconAnswer> {
  const [entries, sources] = await Promise.all([
    readEntries(),
    readAll<{ kind: SourceKind; author: string; counts: Record<string, number>; scanned_at: string }>((from, to) =>
      getDb().from(SOURCES).select('kind, author, counts, scanned_at').not('scanned_at', 'is', null).order('source_id').range(from, to).abortSignal(getSignal())
    ),
  ]);
  const videos = sources.filter(({ kind }) => kind === 'video').length;
  const updatedAt = sources.reduce((newest, { scanned_at }) => (scanned_at > newest ? scanned_at : newest), '');
  return { items: rankEntries(entries, sources), videos, blogs: sources.length - videos, updatedAt };
}

/** Enough to choose from. */
const MAX_READ = 60;

/** Real sentences with an entry. `id` goes into the query, so its letters are checked first. */
export async function readExamples(id: string): Promise<LexiconExample[]> {
  if (!/^[a-z0-9-]{1,120}$/.test(id)) return [];
  const read = async (kind: SourceKind) => {
    const { data, error } = await getDb()
      .from(SOURCES)
      .select(`title, author, url, blog_id, published_at, example:examples->${id}`)
      .eq('kind', kind)
      .not(`examples->${id}`, 'is', null)
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(MAX_READ)
      .abortSignal(getSignal());
    check(error);
    const rows = (data ?? []) as unknown as (Pick<Source, 'title' | 'author' | 'url' | 'blog_id' | 'published_at'> & { example: UsageExample })[];
    return rows.map(({ example, title, author, url, blog_id, published_at }): LexiconExample => ({ ...example, kind, title, author, url, blogId: blog_id, publishedAt: published_at ?? '' }));
  };
  return pickExamples((await Promise.all([read('video'), read('blog')])).flat());
}
