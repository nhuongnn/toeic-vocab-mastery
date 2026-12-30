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
    const refresh = request.nextUrl.searchParams.has('refresh');
    const { posts } = await loadPosts(source, refresh);
    return NextResponse.json(
      { posts: posts.map(({ url, title, publishedAt, excerpt }): BlogPost => ({ url, title, publishedAt, excerpt })) },
      // With the 15 minutes the server keeps a list, what is shown is at most half an hour old.
      { headers: { 'Cache-Control': refresh ? 'no-store' : 'public, max-age=0, s-maxage=900' } }
    );
  } catch (err) {
    return answerFailure(err, 'Chưa lấy được danh sách bài của blog này.');
  }
}
