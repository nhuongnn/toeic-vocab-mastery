import { NextResponse, type NextRequest } from 'next/server';
import type { BlogPost } from '@/types/dev-english';
import { POSTS_PER_PAGE } from '@/lib/dev-english/blog/blogs';
import { answerFailure } from '@/lib/dev-english/blog/errors';
import { loadPosts } from '@/lib/dev-english/blog/server';
import { readPosts, storePosts } from '@/lib/dev-english/blog/shared-db';

const MAX_ADDRESS = 500;
const MAX_PAGE = 10_000;

/**
 * One page of the posts of a blog, newest first. The first page asks the blog for new posts and keeps them
 * in the database. All pages are read from there, so posts that have left the list of the blog stay.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const source = (searchParams.get('blog') ?? '').slice(0, MAX_ADDRESS);
  const page = Number(searchParams.get('page') ?? 1);
  if (!source.startsWith('https://')) return NextResponse.json({ error: 'Không có blog này.' }, { status: 400 });
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) return NextResponse.json({ error: 'Không có trang này.' }, { status: 400 });
  const refresh = searchParams.has('refresh');
  const load = async () => (await loadPosts(source, refresh)).posts.map(({ url, title, publishedAt, excerpt }): BlogPost => ({ url, title, publishedAt, excerpt }));
  const answer = (list: { posts: BlogPost[]; total: number }, seconds: number) =>
    NextResponse.json(list, { headers: { 'Cache-Control': seconds > 0 ? `public, max-age=0, s-maxage=${seconds}` : 'no-store' } });

  let fresh: BlogPost[] | null = null;
  try {
    if (page === 1) {
      fresh = await load();
      await storePosts(source, fresh);
    }
    const stored = await readPosts([source], page);
    // With the 15 minutes the server keeps a list, what is shown is at most half an hour old. Later pages
    // are not kept: an old copy next to a new first page would leave out the posts in between.
    if (stored) return answer(stored, refresh || page > 1 ? 0 : 900);
    fresh ??= await load();
    return answer({ posts: fresh.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE), total: fresh.length }, 0);
  } catch (err) {
    const stored = refresh || page > 1 ? null : await readPosts([source], page);
    return stored ? answer(stored, 60) : answerFailure(err, 'Chưa lấy được danh sách bài của blog này.');
  }
}
