import { NextResponse, type NextRequest } from 'next/server';
import { CHANNEL_ID } from '@/lib/dev-english/video/channels';
import { loadOlderVideos } from '@/lib/dev-english/video/older-videos';

export const maxDuration = 120;

/** Adds older videos of one channel to its list, which YouTube's feed leaves out. */
export async function POST(request: NextRequest) {
  const channelId = request.nextUrl.searchParams.get('channel') ?? '';
  if (!CHANNEL_ID.test(channelId)) return NextResponse.json({ error: 'Không có kênh này.' }, { status: 404 });
  try {
    return NextResponse.json(await loadOlderVideos(channelId));
  } catch (err) {
    console.warn(`[Dev English] Older videos of ${channelId} failed:`, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Chưa tải được video cũ hơn. Thử lại sau ít phút.' }, { status: 502 });
  }
}
