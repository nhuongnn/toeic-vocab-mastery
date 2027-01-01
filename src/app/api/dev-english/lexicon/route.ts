import { NextResponse } from 'next/server';
import { readLexicon } from '@/lib/dev-english/lexicon/db';

/** The words, phrases, sentence frames and grammar that come back often in the videos and articles. */
export async function GET() {
  try {
    const answer = await readLexicon();
    // An empty list fills up as soon as the job has run.
    const seconds = answer.items.length > 0 ? 900 : 0;
    return NextResponse.json(answer, { headers: { 'Cache-Control': seconds ? `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=3600` : 'no-store' } });
  } catch (err) {
    console.warn('[Dev English] Cannot read the lexicon:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Chưa tải được danh sách. Thử lại sau ít phút.' }, { status: 502 });
  }
}
