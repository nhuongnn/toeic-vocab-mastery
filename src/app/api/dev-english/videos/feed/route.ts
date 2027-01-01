import { NextResponse, type NextRequest } from 'next/server';
import type { FeedVideo } from '@/types/dev-english';
import { CHANNEL_ID, VIDEOS_PER_PAGE } from '@/lib/dev-english/video/channels';
import { fetchChannel } from '@/lib/dev-english/video/channels-server';
import { readVideoPage, storeVideos } from '@/lib/dev-english/video/videos-db';

const MAX_PAGE = 10_000;
const SHARED = 'public, max-age=600, s-maxage=1800, stale-while-revalidate=86400';

/**
 * The videos of one channel, newest first. The first page asks YouTube for new ones and keeps them in the
 * database. All pages are read from there, so videos that have left the list of YouTube stay.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const channelId = searchParams.get('channel') ?? '';
  const page = Number(searchParams.get('page') ?? 1);
  if (!CHANNEL_ID.test(channelId)) return NextResponse.json({ error: 'Không có kênh này.' }, { status: 404 });
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) return NextResponse.json({ error: 'Không có trang này.' }, { status: 400 });
  const answer = (list: { videos: FeedVideo[]; total: number }, cache: string) => NextResponse.json(list, { headers: { 'Cache-Control': cache } });

  try {
    if (page > 1) {
      // Not kept by the CDN: an old copy next to a new first page would leave out the videos in between.
      const stored = await readVideoPage(channelId, page);
      if (stored) return answer(stored, 'no-store');
    }
    const channel = await fetchChannel(channelId);
    if (!channel) return NextResponse.json({ error: 'Không có kênh này.' }, { status: 404 });
    const { videos } = channel;
    await storeVideos(videos.map((video) => ({ ...video, channelId })));
    const stored = await readVideoPage(channelId, page);
    if (stored) return answer(stored, page > 1 ? 'no-store' : SHARED);
    return answer({ videos: videos.slice((page - 1) * VIDEOS_PER_PAGE, page * VIDEOS_PER_PAGE), total: videos.length }, 'no-store');
  } catch (err) {
    console.warn('[Dev English] Channel feed failed:', err instanceof Error ? err.message : err);
    const stored = await readVideoPage(channelId, page);
    if (stored) return answer(stored, page > 1 ? 'no-store' : 'public, max-age=0, s-maxage=60');
    return NextResponse.json({ error: 'Chưa lấy được danh sách video của kênh.' }, { status: 502 });
  }
}
