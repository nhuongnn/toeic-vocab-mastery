import { NextResponse, type NextRequest } from 'next/server';
import { readExamples } from '@/lib/dev-english/lexicon/db';

/** Real sentences with one entry of the list, and where they are from. */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id') ?? '';
  try {
    return NextResponse.json({ examples: await readExamples(id) }, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=900' } });
  } catch (err) {
    console.warn('[Dev English] Cannot read examples:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Chưa tải được câu ví dụ.' }, { status: 502 });
  }
}
