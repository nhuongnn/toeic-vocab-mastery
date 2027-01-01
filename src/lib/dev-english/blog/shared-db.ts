import { supabaseAdmin } from '@/lib/supabase';
import type { BlogArticle, BlogPost, LatestPost, StudyItem, Summary } from '@/types/dev-english';
import { POSTS_PER_PAGE, cleanUrl } from './blogs';
import { toOutline, type SharedArticle } from './shared';

/** The posts of the blogs in the database. A failure here never stops a list or an article from being shown. */

const TABLE = 'dev_english_blog_posts';
const TIMEOUT_MS = 8000;
const signal = () => AbortSignal.timeout(TIMEOUT_MS);

async function attempt<T>(what: string, action: () => Promise<T>): Promise<T | null> {
  try {
    return await action();
  } catch (err) {
    console.warn(`[Dev English] Cannot ${what}:`, err instanceof Error ? err.message : err);
    return null;
  }
}
const check = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};
const toIso = (time: string | null) => (time ? new Date(time).toISOString() : '');

const LISTED = 'blog_id, url, title, excerpt, published_at';
const toPost = ({ blog_id, url, title, excerpt, published_at }: { blog_id: string; url: string; title: string; excerpt: string; published_at: string | null }): LatestPost => ({
  blogId: blog_id,
  url,
  title,
  excerpt,
  publishedAt: toIso(published_at),
});

/** Adds new posts and corrects known ones. What the AI wrote about them stays. */
export async function storePosts(blogId: string, posts: BlogPost[]): Promise<void> {
  const db = supabaseAdmin;
  if (!db || posts.length === 0) return;
  await attempt('store blog posts', async () => {
    const rows = posts.map(({ url, title, excerpt, publishedAt }) => ({ blog_id: blogId, url, title, excerpt, published_at: publishedAt || null }));
    check((await db.from(TABLE).upsert(rows, { onConflict: 'blog_id,url' }).abortSignal(signal())).error);
  });
}

/** One page of the posts of these blogs together, newest first. Null when the database has none or does not answer. */
export async function readPosts(blogIds: string[], page: number): Promise<{ posts: LatestPost[]; total: number } | null> {
  const db = supabaseAdmin;
  if (!db) return null;
  return attempt('read blog posts', async () => {
    const from = (page - 1) * POSTS_PER_PAGE;
    const { data, count, error } = await db
      .from(TABLE)
      .select(LISTED, { count: 'exact' })
      .in('blog_id', blogIds)
      .order('listed_at', { ascending: false })
      .order('url')
      .range(from, from + POSTS_PER_PAGE - 1)
      .abortSignal(signal());
    check(error);
    if (!data || !count) return null;
    return { posts: data.map(toPost), total: count };
  });
}

/** The newest post of each blog, newest first. Blogs without posts are left out. Null when the database does not answer. */
export async function readNewestOfEach(blogIds: string[]): Promise<LatestPost[] | null> {
  const db = supabaseAdmin;
  if (!db) return null;
  return attempt('read the newest blog posts', async () => {
    const found = await Promise.all(
      blogIds.map(async (blogId) => {
        const { data, error } = await db
          .from(TABLE)
          .select(`${LISTED}, listed_at`)
          .eq('blog_id', blogId)
          .order('listed_at', { ascending: false })
          .order('url')
          .limit(1)
          .abortSignal(signal());
        check(error);
        return data ?? [];
      })
    );
    return found.flat().sort((a, b) => Date.parse(b.listed_at) - Date.parse(a.listed_at)).map(toPost);
  });
}

/** Only call this with an article the server itself read. Articles that are in no list are not kept. */
export async function storeOutline(blogId: string, url: string, article: BlogArticle): Promise<void> {
  const db = supabaseAdmin;
  if (!db || !blogId) return;
  await attempt('store the outline of an article', async () => {
    const outline = await toOutline(article);
    check((await db.from(TABLE).update({ outline }).eq('blog_id', blogId).eq('url', url).abortSignal(signal())).error);
  });
}

export async function readShared(blogId: string, url: string): Promise<SharedArticle | null> {
  const db = supabaseAdmin;
  if (!db || !blogId) return null;
  return attempt('read a shared article', async () => {
    const { data, error } = await db
      .from(TABLE)
      .select('title, published_at, outline, translation, summary, study')
      .eq('blog_id', blogId)
      .eq('url', url)
      .abortSignal(signal())
      .maybeSingle();
    check(error);
    if (!data?.outline) return null;
    const { title, published_at, outline, translation, summary, study } = data;
    return { title, publishedAt: toIso(published_at), outline, translation: translation ?? {}, summary, study };
  });
}

/** Only call this with what the AI wrote about a text that was matched with the outline: see shared.ts. */
export async function storeAiWork(blogId: string, url: string, work: { translation?: Record<string, string>; summary?: Summary; study?: StudyItem[] }): Promise<void> {
  const db = supabaseAdmin;
  if (!db) return;
  await attempt('store what the AI wrote', async () => {
    const next = { ...work };
    if (work.translation) {
      // Another learner may have had other pieces translated in the meantime.
      const { data, error } = await db.from(TABLE).select('translation').eq('blog_id', blogId).eq('url', url).abortSignal(signal()).maybeSingle();
      check(error);
      next.translation = { ...data?.translation, ...work.translation };
    }
    check((await db.from(TABLE).update(next).eq('blog_id', blogId).eq('url', url).abortSignal(signal())).error);
  });
}

/** Which article the page asks about. Pasted ones and those outside a blog have none. */
export function readPlace(body: unknown): { blogId: string; url: string } | null {
  const { blogId, url } = (body ?? {}) as Record<string, unknown>;
  if (typeof blogId !== 'string' || typeof url !== 'string' || !blogId || blogId.length > 1000 || url.length > 2000) return null;
  const address = cleanUrl(url);
  return address ? { blogId, url: address } : null;
}
