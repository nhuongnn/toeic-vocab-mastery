import { NextResponse, type NextRequest } from 'next/server';
import type { FeedVideo } from '@/types/dev-english';
import { VIDEOS_PER_PAGE, parseChannelIds } from '@/lib/dev-english/video/channels';
import { fetchChannel } from '@/lib/dev-english/video/channels-server';
import { readNewestOfEach, readVideoPage, storeVideos } from '@/lib/dev-english/video/videos-db';

const MAX_PAGE = 10_000;
const SHARED = 'public, max-age=600, s-maxage=1800, stale-while-revalidate=86400';
/** People open the list of all channels to see what is new, so the browser asks again and the CDN may not answer with yesterday's. */
const SHARED_ALL = 'public, max-age=0, s-maxage=900';
const SHARED_BRIEFLY = 'public, max-age=0, s-maxage=60';

interface VideoPage {
  videos: FeedVideo[];
  total: number;
  /** Channels that YouTube did not answer for. Only in lists of several channels. */
  missing?: string[];
  /** The newest video of each channel, so those that post rarely are seen too. Only on the first page of several channels. */
  newest?: FeedVideo[];
}

/**
 * The videos of one channel, or of several with commas between their ids, newest first. The first page asks
 * YouTube for new ones and keeps them in the database. All pages are read from there, so videos that have left
 * the list of YouTube stay.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const channelIds = parseChannelIds(searchParams.get('channel') ?? '');
  const page = Number(searchParams.get('page') ?? 1);
  if (!channelIds) return NextResponse.json({ error: 'Không có kênh này.' }, { status: 404 });
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) return NextResponse.json({ error: 'Không có trang này.' }, { status: 400 });
  const answer = (list: VideoPage, cache: string) => NextResponse.json(list, { headers: { 'Cache-Control': cache } });
  const readStored = async (): Promise<VideoPage | null> => {
    const [stored, newest] = await Promise.all([
      readVideoPage(channelIds, page),
      page === 1 && channelIds.length > 1 ? readNewestOfEach(channelIds) : null,
    ]);
    return stored && { ...stored, ...(newest && { newest }) };
  };

  try {
    if (page > 1) {
      // Not kept by the CDN: an old copy next to a new first page would leave out the videos in between.
      const stored = await readVideoPage(channelIds, page);
      if (stored) return answer(stored, 'no-store');
    }
    const feeds = await Promise.allSettled(channelIds.map(fetchChannel));
    const failed = feeds.flatMap((feed, at) => (feed.status === 'rejected' ? [{ id: channelIds[at], reason: feed.reason as unknown }] : []));
    if (failed.length === channelIds.length) throw failed[0].reason;
    for (const { id, reason } of failed) {
      console.warn(`[Dev English] Channel feed of ${id} failed:`, reason instanceof Error ? reason.message : reason);
    }
    const found = feeds.flatMap((feed, at) => (feed.status === 'fulfilled' && feed.value ? [{ id: channelIds[at], videos: feed.value.videos }] : []));
    if (found.length === 0 && failed.length === 0) return NextResponse.json({ error: 'Không có kênh này.' }, { status: 404 });

    const videos = found.flatMap((channel) => channel.videos.map((video) => ({ ...video, channelId: channel.id })));
    await storeVideos(videos);
    const missing = failed.length > 0 ? { missing: failed.map(({ id }) => id) } : {};
    const stored = await readStored();
    if (stored) {
      const shared = failed.length > 0 ? SHARED_BRIEFLY : channelIds.length > 1 ? SHARED_ALL : SHARED;
      return answer({ ...stored, ...missing }, page > 1 ? 'no-store' : shared);
    }
    const newest = videos
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice((page - 1) * VIDEOS_PER_PAGE, page * VIDEOS_PER_PAGE)
      .map(({ id, title, author, publishedAt }) => ({ id, title, author, publishedAt }));
    return answer({ videos: newest, total: videos.length, ...missing }, 'no-store');
  } catch (err) {
    console.warn('[Dev English] Channel feed failed:', err instanceof Error ? err.message : err);
    const stored = await readStored();
    if (stored) {
      const missing = channelIds.length > 1 && page === 1 ? { missing: channelIds } : {};
      return answer({ ...stored, ...missing }, page > 1 ? 'no-store' : SHARED_BRIEFLY);
    }
    return NextResponse.json({ error: 'Chưa lấy được danh sách video của kênh.' }, { status: 502 });
  }
}
