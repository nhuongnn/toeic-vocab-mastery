import { NextResponse, type NextRequest } from 'next/server';
import { deleteVideo, isOwnPage, readLibrary } from '@/lib/dev-english/video/library-server';
import { VIDEO_ID } from '@/lib/dev-english/video/youtube';

export async function DELETE(request: NextRequest, ctx: RouteContext<'/api/dev-english/videos/library/[id]'>) {
  const { id } = await ctx.params;
  if (!isOwnPage(request)) return NextResponse.json({ error: 'Chỉ xoá được từ app trên máy của bạn.' }, { status: 403 });
  if (!VIDEO_ID.test(id)) return NextResponse.json({ error: 'Mã video không hợp lệ.' }, { status: 400 });
  try {
    await deleteVideo(id);
  } catch (err) {
    console.warn('[Dev English] Cannot delete the video:', err);
    return NextResponse.json({ error: 'Không xoá được video. Có thể file đang được mở ở chỗ khác.' }, { status: 500 });
  }
  return NextResponse.json(await readLibrary(), { headers: { 'Cache-Control': 'no-store' } });
}
