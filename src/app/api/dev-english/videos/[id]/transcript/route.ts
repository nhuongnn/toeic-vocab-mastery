import { NextResponse, after, type NextRequest } from 'next/server';
import { fetchTranscript } from '@/lib/dev-english/video/captions-server';
import { isLocalRequest, readSavedTranscript } from '@/lib/dev-english/video/library-server';
import { readSharedTranscript, shareTranscript } from '@/lib/dev-english/video/shared-transcripts';
import { VIDEO_ID } from '@/lib/dev-english/video/youtube';

/** Title and English captions. `lines` is empty when there are none; the learner can then paste them. */
export async function GET(request: NextRequest, ctx: RouteContext<'/api/dev-english/videos/[id]/transcript'>) {
  const { id } = await ctx.params;
  if (!VIDEO_ID.test(id)) return NextResponse.json({ error: 'Mã video không hợp lệ.' }, { status: 400 });
  const isLocal = isLocalRequest(request);
  // The copy on disk also works without a network.
  const saved = isLocal ? await readSavedTranscript(id) : null;
  if (saved) {
    after(() => shareTranscript(saved));
    return NextResponse.json(saved);
  }
  // YouTube refuses the deployed site, so there the shared copy comes first.
  const shared = isLocal ? null : await readSharedTranscript(id);
  let transcript = shared ?? (await fetchTranscript(id));
  if (isLocal) {
    if (transcript?.lines.length) {
      const fresh = transcript;
      after(() => shareTranscript(fresh));
    } else transcript = (await readSharedTranscript(id)) ?? transcript;
  }
  if (!transcript) {
    return NextResponse.json({ error: 'Không tìm thấy video này, hoặc YouTube chưa trả lời.' }, { status: 502 });
  }
  return NextResponse.json(transcript, {
    headers: { 'Cache-Control': transcript.lines.length ? 'public, max-age=3600, s-maxage=86400' : 'no-store' },
  });
}
