import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import type { NextRequest } from 'next/server';
import { extractAudio, isLocalRequest } from '@/lib/dev-english/video/library-server';
import { VIDEO_ID } from '@/lib/dev-english/video/youtube';

/** The sound of a saved video as a file, to be copied to a phone and heard there with the screen off. */
export async function GET(request: NextRequest, ctx: RouteContext<'/api/dev-english/videos/library/[id]/audio'>) {
  const { id } = await ctx.params;
  if (!isLocalRequest(request) || !VIDEO_ID.test(id)) return new Response(null, { status: 404 });
  const audio = await extractAudio(id);
  if (!audio) return new Response('Chưa tách được âm thanh của video này.', { status: 404 });
  const name = `${audio.title.replace(/[^\p{L}\p{N} .,-]+/gu, ' ').trim().slice(0, 80)} [${id}].m4a`;
  return new Response(Readable.toWeb(createReadStream(audio.file)) as ReadableStream<Uint8Array>, {
    headers: {
      'Content-Type': 'audio/mp4',
      'Content-Length': String(audio.size),
      'Content-Disposition': `attachment; filename="${id}.m4a"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'no-store',
    },
  });
}
