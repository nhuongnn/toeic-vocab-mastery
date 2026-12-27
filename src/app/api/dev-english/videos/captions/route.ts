import { NextResponse, type NextRequest } from 'next/server';
import { readCaptionSources } from '@/lib/dev-english/video/shared-transcripts';
import { VIDEO_ID } from '@/lib/dev-english/video/youtube';

const MAX_IDS = 200;

/** Which of these videos have stored captions, and who wrote them. */
export async function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get('ids') ?? '').split(',').filter((id) => VIDEO_ID.test(id)).slice(0, MAX_IDS);
  const sources = ids.length ? await readCaptionSources(ids) : {};
  if (!sources) return NextResponse.json({ error: 'Chưa đọc được danh sách phụ đề.' }, { status: 502 });
  return NextResponse.json({ sources }, { headers: { 'Cache-Control': 'no-store' } });
}
