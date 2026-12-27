import { NextResponse, type NextRequest } from 'next/server';
import { videoChannels } from '@/data/dev-english/video-channels';
import { parseFeed } from '@/lib/dev-english/video/feed';

/** The latest videos of one channel, from its public feed. */
export async function GET(request: NextRequest) {
  const channel = videoChannels.find(({ id }) => id === request.nextUrl.searchParams.get('channel'));
  if (!channel) return NextResponse.json({ error: 'Không có kênh này trong danh sách.' }, { status: 400 });
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`, {
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) throw new Error(`feed answered HTTP ${res.status}`);
    return NextResponse.json(
      { videos: parseFeed(await res.text()) },
      { headers: { 'Cache-Control': 'public, max-age=600, s-maxage=1800, stale-while-revalidate=86400' } }
    );
  } catch (err) {
    console.warn('[Dev English] Channel feed failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Chưa lấy được danh sách video của kênh.' }, { status: 502 });
  }
}
