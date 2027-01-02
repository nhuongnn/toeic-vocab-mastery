import { NextResponse, type NextRequest } from 'next/server';
import { findShow } from '@/lib/dev-english/podcast/episodes';
import { fetchEpisodes } from '@/lib/dev-english/podcast/feed-server';

export const maxDuration = 30;

/** All episodes of a show, newest first. The page searches and turns pages by itself. */
export async function GET(request: NextRequest) {
  const show = findShow(request.nextUrl.searchParams.get('show') ?? '');
  if (!show) return NextResponse.json({ error: 'Không có chương trình này.' }, { status: 404 });
  try {
    const episodes = await fetchEpisodes(show);
    return NextResponse.json(
      { episodes },
      { headers: { 'Cache-Control': `public, max-age=600, s-maxage=${show.ended ? 86400 : 1800}, stale-while-revalidate=86400` } }
    );
  } catch (err) {
    console.warn('[Dev English] Podcast feed failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Chưa lấy được danh sách tập.' }, { status: 502 });
  }
}
