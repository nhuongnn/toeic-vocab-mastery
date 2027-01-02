import { NextResponse, type NextRequest } from 'next/server';
import { getSoundFile } from '@/lib/dev-english/podcast/episodes';
import { readRange } from '@/lib/dev-english/podcast/mp4';
import { fetchPiece, getSound } from '@/lib/dev-english/podcast/sound-server';

/** Seconds. The first time the whole file is read, normally in 2 to 6. */
export const maxDuration = 120;

/** About a minute of sound. Browsers ask for the next piece themselves, and a jump wastes little. */
const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 90_000;

/** The sound of an episode in a form in which browsers jump to the right moment. Nothing is stored. */
export async function GET(request: NextRequest) {
  const url = getSoundFile(request.nextUrl.searchParams.get('e') ?? '');
  if (!url) return NextResponse.json({ error: 'Không có tập này.' }, { status: 404 });
  const sendOriginal = (cache: string) => new NextResponse(null, { status: 307, headers: { Location: url, 'Cache-Control': cache } });
  try {
    const sound = await getSound(url);
    if (!sound) return sendOriginal('public, max-age=86400, s-maxage=86400');
    const { header, start, bytes, total } = sound;
    const size = header.length + bytes;
    const range = readRange(request.headers.get('range'), size);
    if (!range) return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    const { from } = range;
    const isPart = request.headers.has('range');
    const to = isPart ? Math.min(range.to, from + MAX_BYTES - 1) : range.to;

    const front = header.subarray(from, to + 1);
    let rest: ReadableStream<Uint8Array> | null = null;
    if (to >= header.length) {
      const shift = start - header.length;
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(TIMEOUT_MS)]);
      const piece = await fetchPiece(url, Math.max(from, header.length) + shift, to + shift, signal);
      if (piece.total !== total) {
        await piece.res.body?.cancel();
        throw new Error('the sound file has changed');
      }
      rest = piece.res.body;
    }
    const reader = rest?.getReader();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        if (front.length > 0) controller.enqueue(new Uint8Array(front));
        if (!reader) controller.close();
      },
      async pull(controller) {
        const { done, value } = await reader!.read();
        if (done) controller.close();
        else controller.enqueue(value);
      },
      cancel: (reason) => reader?.cancel(reason),
    });
    return new NextResponse(body, {
      status: isPart ? 206 : 200,
      headers: {
        'Content-Type': 'audio/mp4',
        'Accept-Ranges': 'bytes',
        'Content-Length': String(to - from + 1),
        ...(isPart && { 'Content-Range': `bytes ${from}-${to}/${size}` }),
        'Cache-Control': 'private, max-age=86400',
      },
    });
  } catch (err) {
    if (!request.signal.aborted) console.warn(`[Dev English] Sound of ${url} is sent as it is:`, err instanceof Error ? err.message : err);
    return sendOriginal('no-store');
  }
}
