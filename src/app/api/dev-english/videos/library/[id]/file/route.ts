import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import type { NextRequest } from 'next/server';
import { findVideoFile, isLocalRequest } from '@/lib/dev-english/video/library-server';
import { parseRange } from '@/lib/dev-english/video/range';
import { VIDEO_ID } from '@/lib/dev-english/video/youtube';

/** The saved video. Browsers ask for one part at a time, and cannot seek without it. */
export async function GET(request: NextRequest, ctx: RouteContext<'/api/dev-english/videos/library/[id]/file'>) {
  const { id } = await ctx.params;
  const video = isLocalRequest(request) && VIDEO_ID.test(id) ? await findVideoFile(id) : null;
  if (!video) return new Response(null, { status: 404 });
  const range = parseRange(request.headers.get('range'), video.size);
  if (range === 'invalid') {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${video.size}` } });
  }
  const { first, last } = range ?? { first: 0, last: video.size - 1 };
  const stream = createReadStream(video.file, { start: first, end: last });
  return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
    status: range ? 206 : 200,
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(last - first + 1),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      ...(range && { 'Content-Range': `bytes ${first}-${last}/${video.size}` }),
    },
  });
}
