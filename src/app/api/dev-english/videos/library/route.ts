import { NextResponse, type NextRequest } from 'next/server';
import type { VideoLibrary } from '@/types/dev-english';
import { fetchTranscript } from '@/lib/dev-english/video/captions-server';
import { isLocalRequest, isOwnPage, readLibrary, startDownload } from '@/lib/dev-english/video/library-server';
import { VIDEO_ID } from '@/lib/dev-english/video/youtube';

const DISABLED: VideoLibrary = { enabled: false, ready: false, saved: [], downloads: [] };
const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };

export async function GET(request: NextRequest) {
  return NextResponse.json(isLocalRequest(request) ? await readLibrary() : DISABLED, NO_STORE);
}

export async function POST(request: NextRequest) {
  if (!isOwnPage(request)) {
    return NextResponse.json({ error: 'Chỉ tải được khi chạy app trên máy của bạn.' }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  if (typeof body?.id !== 'string' || !VIDEO_ID.test(body.id)) {
    return NextResponse.json({ error: 'Mã video không hợp lệ.' }, { status: 400 });
  }
  const transcript = await fetchTranscript(body.id);
  if (!transcript) {
    return NextResponse.json({ error: 'Không tìm thấy video này, hoặc YouTube chưa trả lời.' }, { status: 502 });
  }
  if ((await startDownload(transcript)) === 'no-tools') {
    return NextResponse.json({ error: 'Chưa có công cụ tải. Chạy "npm run setup:videos" trong thư mục dự án.' }, { status: 409 });
  }
  return NextResponse.json(await readLibrary(), NO_STORE);
}
