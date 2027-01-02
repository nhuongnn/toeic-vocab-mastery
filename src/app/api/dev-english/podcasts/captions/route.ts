import { NextResponse, connection } from 'next/server';
import { listCaptions } from '@/lib/dev-english/podcast/transcripts-db';

/** Which episodes have captions, and how far they go. */
export async function GET() {
  await connection();
  try {
    return NextResponse.json({ captions: await listCaptions() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.warn('[Dev English] Cannot list podcast captions:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Chưa đọc được danh sách phụ đề.' }, { status: 502 });
  }
}
