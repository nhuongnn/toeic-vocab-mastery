import { NextResponse, type NextRequest } from 'next/server';
import type { LatestPage, LatestPost } from '@/types/dev-english';
import { POSTS_PER_PAGE, readBlogIds } from '@/lib/dev-english/blog/blogs';
import { answerFailure } from '@/lib/dev-english/blog/errors';
import { loadPosts } from '@/lib/dev-english/blog/server';
import { readNewestOfEach, readPosts, storePosts } from '@/lib/dev-english/blog/shared-db';

const MAX_PAGE = 10_000;
/** One slow blog must not hold up the posts of the others. */
const PATIENCE_MS = 8000;

async function load(blogId: string): Promise<LatestPost[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('too slow')), PATIENCE_MS);
  });
  try {
    const { posts } = await Promise.race([loadPosts(blogId), late]);
    return posts.map(({ url, title, publishedAt, excerpt }) => ({ blogId, url, title, publishedAt, excerpt }));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One page of the posts of several blogs together, newest first. As with the list of one blog, the first page
 * asks the blogs for new posts, and all pages are read from the database. That can take seconds, so with `stored`
 * the answer is only what the database has.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const blogIds = readBlogIds(searchParams.getAll('blog'));
  const page = Number(searchParams.get('page') ?? 1);
  if (!blogIds) return NextResponse.json({ error: 'Không có blog này.' }, { status: 400 });
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) return NextResponse.json({ error: 'Không có trang này.' }, { status: 400 });
  // Later pages are not kept: an old copy next to a new first page would leave out the posts in between.
  const answer = (list: LatestPage, seconds: number) =>
    NextResponse.json(list, { headers: { 'Cache-Control': seconds > 0 && page === 1 ? `public, max-age=0, s-maxage=${seconds}` : 'no-store' } });

  if (searchParams.has('stored')) {
    const [stored, newest] = await Promise.all([readPosts(blogIds, page), page === 1 ? readNewestOfEach(blogIds) : null]);
    return stored ? answer({ ...stored, ...(newest && { newest }) }, 60) : NextResponse.json({ error: 'Chưa có bài nào được lưu.' }, { status: 404 });
  }
  if (page > 1) {
    const stored = await readPosts(blogIds, page);
    if (stored) return answer(stored, 0);
  }
  const missing: string[] = [];
  let failure: unknown = null;
  const lists = await Promise.all(
    blogIds.map(async (blogId) => {
      try {
        const posts = await load(blogId);
        await storePosts(blogId, posts);
        return posts;
      } catch (err) {
        console.warn(`[Dev English] Blog ${blogId} failed:`, err instanceof Error ? err.message : err);
        missing.push(blogId);
        failure = err;
        return [];
      }
    })
  );
  const [stored, newest] = await Promise.all([readPosts(blogIds, page), page === 1 ? readNewestOfEach(blogIds) : null]);
  const extra = { ...(missing.length > 0 && { missing }), ...(newest && { newest }) };
  if (stored) return answer({ ...stored, ...extra }, missing.length > 0 ? 60 : 900);
  const fresh = lists.flat().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (fresh.length === 0) return answerFailure(failure, 'Chưa lấy được danh sách bài của các blog.');
  return answer({ posts: fresh.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE), total: fresh.length, ...extra }, 0);
}
