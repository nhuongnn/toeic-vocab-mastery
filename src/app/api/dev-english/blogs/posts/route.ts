import { NextResponse, type NextRequest } from 'next/server';
import type { BlogPost } from '@/types/dev-english';
import { answerFailure } from '@/lib/dev-english/blog/errors';
import { loadPosts } from '@/lib/dev-english/blog/server';

const MAX_ADDRESS = 500;

/** The posts of one blog, newest first. */
export async function GET(request: NextRequest) {
  const source = (request.nextUrl.searchParams.get('blog') ?? '').slice(0, MAX_ADDRESS);
  if (!source.startsWith('https://')) return NextResponse.json({ error: 'Không có blog này.' }, { status: 400 });
  try {
    const { posts } = await loadPosts(source);
    return NextResponse.json(
      { posts: posts.map(({ url, title, publishedAt, excerpt }): BlogPost => ({ url, title, publishedAt, excerpt })) },
      { headers: { 'Cache-Control': 'public, max-age=600, s-maxage=1800, stale-while-revalidate=86400' } }
    );
  } catch (err) {
    return answerFailure(err, 'Chưa lấy được danh sách bài của blog này.');
  }
}
