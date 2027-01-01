import { NextResponse, type NextRequest } from 'next/server';
import { answerFailure } from '@/lib/dev-english/blog/errors';
import { cleanUrl } from '@/lib/dev-english/blog/blogs';
import { toTranslated } from '@/lib/dev-english/blog/shared';
import { readShared, storeOutline } from '@/lib/dev-english/blog/shared-db';
import { loadArticle } from '@/lib/dev-english/blog/server';

const MAX_ADDRESS = 1000;

/** One article as blocks of text, code and images. When its page does not answer, what the database has of it: a TranslatedArticle. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const [url, blog] = [searchParams.get('u') ?? '', searchParams.get('b') ?? ''];
  if (!url || url.length > MAX_ADDRESS || blog.length > MAX_ADDRESS) {
    return NextResponse.json({ error: 'Link bài viết không hợp lệ.' }, { status: 400 });
  }
  const address = cleanUrl(url) ?? '';
  try {
    const article = await loadArticle(url, blog.startsWith('https://') ? blog : null);
    await storeOutline(blog, address, article);
    return NextResponse.json(article, { headers: { 'Cache-Control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400' } });
  } catch (err) {
    const shared = await readShared(blog, address);
    const translated = shared && toTranslated(address, shared);
    if (translated) return NextResponse.json({ translated }, { headers: { 'Cache-Control': 'no-store' } });
    return answerFailure(err, 'Chưa đọc được bài viết ở link này.');
  }
}
