import { NextResponse, type NextRequest } from 'next/server';
import { fetchChannel, resolveChannelId } from '@/lib/dev-english/video/channels-server';

const MAX_INPUT = 300;

/** Finds the channel behind a link or an @name. */
export async function GET(request: NextRequest) {
  const input = (request.nextUrl.searchParams.get('q') ?? '').slice(0, MAX_INPUT);
  try {
    const id = await resolveChannelId(input);
    const channel = id && (await fetchChannel(id));
    if (!channel) {
      return NextResponse.json({ error: 'Không tìm thấy kênh này. Thử dán link một video của kênh.' }, { status: 404 });
    }
    return NextResponse.json({ id, name: channel.name });
  } catch (err) {
    console.warn('[Dev English] Channel lookup failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'YouTube chưa trả lời. Thử lại sau ít phút.' }, { status: 502 });
  }
}
