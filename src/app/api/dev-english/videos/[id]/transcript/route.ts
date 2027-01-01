import { NextResponse, after, type NextRequest } from 'next/server';
import { canUseProvider, checkUserAIQuota, recordUserAIUsage } from '@/lib/ai/system-ai-settings';
import { isGeminiConfigured } from '@/lib/ai/gemini-provider';
import { isOwner, readUser } from '@/lib/dev-english/video/account';
import { MAX_AI_SECONDS, transcribeWithAi } from '@/lib/dev-english/video/ai-captions';
import { fetchTitle, fetchTranscript } from '@/lib/dev-english/video/captions-server';
import { isLocalRequest, readSavedTranscript } from '@/lib/dev-english/video/library-server';
import { readReceived } from '@/lib/dev-english/video/received';
import { addOriginal, readSharedTranscript, shareTranscript } from '@/lib/dev-english/video/shared-transcripts';
import { VIDEO_ID } from '@/lib/dev-english/video/youtube';
import type { VideoTranscript } from '@/types/dev-english';

/** Seconds. A one-hour video takes Gemini a minute or two. */
export const maxDuration = 300;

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
  // The shared copy comes first: YouTube refuses the deployed site, and soon anybody who asks too often.
  // The learner's machine asks again only to replace what AI wrote.
  const shared = await readSharedTranscript(id);
  let transcript = shared;
  if (!shared || (isLocal && shared.source === 'ai')) {
    const fresh = await fetchTranscript(id);
    if (isLocal && fresh?.lines.length) after(() => shareTranscript(fresh));
    transcript = fresh?.lines.length ? fresh : (shared ?? fresh);
  }
  if (!transcript) {
    return NextResponse.json({ error: 'Không tìm thấy video này, hoặc YouTube chưa trả lời.' }, { status: 502 });
  }
  return NextResponse.json(transcript, {
    headers: { 'Cache-Control': transcript.lines.length && transcript.source !== 'ai' ? 'public, max-age=3600, s-maxage=86400' : 'no-store' },
  });
}

/** Lets Gemini write the captions, and keeps them for the next visit. */
export async function POST(request: NextRequest, ctx: RouteContext<'/api/dev-english/videos/[id]/transcript'>) {
  const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { duration?: unknown } | null;
  const duration = Math.ceil(Number(body?.duration));
  if (!VIDEO_ID.test(id) || !(duration > 0)) return refuse('Chưa biết độ dài video. Đợi video hiện ra rồi thử lại.', 400);
  if (duration > MAX_AI_SECONDS) return refuse('Video dài hơn 1 giờ, quá dài để AI tạo phụ đề.', 400);
  const user = await readUser(request);
  if (!user) return refuse('Đăng nhập để tạo phụ đề bằng AI.', 401);

  // Somebody may have made them already.
  const shared = await readSharedTranscript(id);
  if (shared) return NextResponse.json(shared);

  const account = { userId: user.id, userEmail: user.email };
  const quota = await checkUserAIQuota(account);
  if (!quota.allowed) return refuse(quota.reason ?? 'Đã hết lượt AI hôm nay.', 429);
  if (!canUseProvider('gemini') || !isGeminiConfigured()) return refuse('AI đang tắt.', 503);
  const info = await fetchTitle(id);
  if (!info) return refuse('Không tìm thấy video này, hoặc video không công khai.', 404);

  try {
    const lines = await transcribeWithAi(id, duration);
    recordUserAIUsage({ ...account, provider: 'gemini' });
    if (lines.length === 0) return refuse('AI không nghe thấy lời nói tiếng Anh trong video này.', 422);
    const transcript: VideoTranscript = { videoId: id, ...info, duration, source: 'ai', lines };
    await shareTranscript(transcript);
    return NextResponse.json(transcript);
  } catch (err) {
    console.warn(`[Dev English] AI captions of ${id} failed:`, err instanceof Error ? err.message : err);
    return refuse('AI đang bận hoặc không đọc được video này. Thử lại sau ít phút.', 502);
  }
}

/** Takes captions that the owner's phone got from YouTube. They replace those of AI, never YouTube's own. */
export async function PUT(request: NextRequest, ctx: RouteContext<'/api/dev-english/videos/[id]/transcript'>) {
  const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });
  const { id } = await ctx.params;
  if (!VIDEO_ID.test(id)) return refuse('Mã video không hợp lệ.', 400);
  if (!(await isOwner(request))) return refuse('Tài khoản này không gửi được phụ đề.', 403);
  const transcript = readReceived(id, await request.json().catch(() => null));
  if (!transcript) return refuse('Phụ đề không hợp lệ.', 400);
  const stored = await addOriginal(transcript);
  if (stored === null) return refuse('Chưa lưu được phụ đề.', 502);
  return NextResponse.json({ stored });
}
