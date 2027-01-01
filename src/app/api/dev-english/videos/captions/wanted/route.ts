import { NextResponse, type NextRequest } from 'next/server';
import { isOwner } from '@/lib/dev-english/video/account';
import { listWantedCaptions } from '@/lib/dev-english/video/shared-transcripts';

/** Videos without YouTube's own captions, for the owner's phone to get them (PUT /videos/[id]/transcript). */
export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!(await isOwner(request))) return NextResponse.json({ error: 'Tài khoản này không gửi được phụ đề.' }, { status: 403, headers });
  const ids = await listWantedCaptions();
  if (!ids) return NextResponse.json({ error: 'Chưa đọc được danh sách phụ đề.' }, { status: 502, headers });
  return NextResponse.json({ ids }, { headers });
}
