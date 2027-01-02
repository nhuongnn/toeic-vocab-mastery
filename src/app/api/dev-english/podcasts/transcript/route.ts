import { NextResponse, type NextRequest } from 'next/server';
import { canUseProvider, checkUserAIQuota, recordUserAIUsage } from '@/lib/ai/system-ai-settings';
import { isCloudflareAiConfigured } from '@/lib/cloudflare-ai';
import { isEpisodeId } from '@/lib/dev-english/podcast/episodes';
import { fetchEpisode } from '@/lib/dev-english/podcast/feed-server';
import { QuotaError, transcribePart } from '@/lib/dev-english/podcast/transcribe';
import { addPart, readStoredEpisode, startEpisode, type StoredEpisode } from '@/lib/dev-english/podcast/transcripts-db';
import { readUser } from '@/lib/dev-english/video/account';
import { cuesToLines } from '@/lib/dev-english/video/transcript';
import type { PodcastTranscript } from '@/types/dev-english';

/** Seconds. One part normally takes 15 to 30. */
export const maxDuration = 180;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });
const warn = (what: string, err: unknown) => console.warn(`[Dev English] ${what}:`, err instanceof Error ? err.message : err);

/** The captions written so far, or null when there are none. */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('e') ?? '';
  if (!isEpisodeId(id)) return refuse('Không có tập này.', 404);
  try {
    const transcript = (await readStoredEpisode(id))?.transcript ?? null;
    return NextResponse.json({ transcript }, { headers: { 'Cache-Control': transcript?.done ? 'public, max-age=3600, s-maxage=86400' : 'no-store' } });
  } catch (err) {
    warn(`Cannot read captions of ${id}`, err);
    return refuse('Chưa đọc được phụ đề đã lưu. Thử lại sau ít phút.', 502);
  }
}

/** Writes down the next few minutes of an episode and answers with everything known so far. */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!isEpisodeId(id)) return refuse('Không có tập này.', 404);
  const user = await readUser(request);
  if (!user) return refuse('Đăng nhập để tạo phụ đề bằng AI.', 401);

  let stored: StoredEpisode | null;
  try {
    stored = await readStoredEpisode(id);
    if (stored?.transcript.done) return NextResponse.json({ transcript: stored.transcript });
  } catch (err) {
    warn(`Cannot read captions of ${id}`, err);
    return refuse('Kho phụ đề chưa sẵn sàng. Thử lại sau ít phút.', 502);
  }

  const account = { userId: user.id, userEmail: user.email };
  const quota = await checkUserAIQuota(account);
  if (!quota.allowed) return refuse(quota.reason ?? 'Đã hết lượt AI hôm nay.', 429);
  if (!canUseProvider('cloudflare') || !isCloudflareAiConfigured()) return refuse('AI đang tắt.', 503);

  try {
    if (!stored) {
      const episode = await fetchEpisode(id);
      if (!episode) return refuse('Không có tập này.', 404);
      await startEpisode(episode);
      stored = await readStoredEpisode(id);
      if (!stored) throw new Error('the new row is missing');
    }
    const { transcript, audioUrl, next: from } = stored;
    const { cues, next, done } = await transcribePart(audioUrl, from, `${transcript.author}. ${transcript.title}`);
    // One turn for an episode, however many parts it has.
    if (from.byte === 0) recordUserAIUsage({ ...account, provider: 'cloudflare' });
    const lines = [...transcript.lines, ...cuesToLines(cues)];
    if (await addPart(id, from, { lines, next, done })) {
      return NextResponse.json({ transcript: { ...transcript, lines, reached: next.time, done } satisfies PodcastTranscript });
    }
    return NextResponse.json({ transcript: (await readStoredEpisode(id))?.transcript ?? transcript });
  } catch (err) {
    warn(`Captions of ${id} failed`, err);
    if (err instanceof QuotaError) {
      return refuse('Đã hết lượng AI miễn phí của hôm nay. Phần đã có vẫn được giữ, làm tiếp sau 7 giờ sáng.', 429);
    }
    return refuse('AI đang bận hoặc chưa tải được âm thanh. Thử lại sau ít phút.', 502);
  }
}
