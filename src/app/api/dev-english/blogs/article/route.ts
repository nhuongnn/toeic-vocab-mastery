import { NextResponse, type NextRequest } from 'next/server';
import { answerFailure } from '@/lib/dev-english/blog/errors';
import { loadArticle } from '@/lib/dev-english/blog/server';

const MAX_ADDRESS = 1000;

/** One article as blocks of text, code and images. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const [url, blog] = [searchParams.get('u') ?? '', searchParams.get('b') ?? ''];
  if (!url || url.length > MAX_ADDRESS || blog.length > MAX_ADDRESS) {
    return NextResponse.json({ error: 'Link bài viết không hợp lệ.' }, { status: 400 });
  }
  try {
    const article = await loadArticle(url, blog.startsWith('https://') ? blog : null);
    return NextResponse.json(article, { headers: { 'Cache-Control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400' } });
  } catch (err) {
    return answerFailure(err, 'Chưa đọc được bài viết ở link này.');
  }
}
