import { NextResponse, type NextRequest } from 'next/server';
import { fetchChannel } from '@/lib/dev-english/video/channels-server';

/** The latest videos of one channel, from its public feed. */
export async function GET(request: NextRequest) {
  try {
    const channel = await fetchChannel(request.nextUrl.searchParams.get('channel') ?? '');
    if (!channel) return NextResponse.json({ error: 'Không có kênh này.' }, { status: 404 });
    return NextResponse.json(
      { videos: channel.videos },
      { headers: { 'Cache-Control': 'public, max-age=600, s-maxage=1800, stale-while-revalidate=86400' } }
    );
  } catch (err) {
    console.warn('[Dev English] Channel feed failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Chưa lấy được danh sách video của kênh.' }, { status: 502 });
  }
}
