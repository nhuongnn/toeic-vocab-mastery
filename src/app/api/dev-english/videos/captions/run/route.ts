import { NextResponse, after, type NextRequest } from 'next/server';
import { runCaptionJob } from '@/lib/dev-english/video/caption-job';

/** Seconds. The job plans its work to end before this. */
export const maxDuration = 300;

/** A run handles a few videos and starts the next one. This only stops a chain that would never end. */
const MAX_RUNS = 20;

/**
 * Vercel Cron calls this every day at 23:00 UTC, which is 6:00 in Vietnam, and sends CRON_SECRET by itself.
 * The answer comes at once and the work goes on after it.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const run = Number(request.nextUrl.searchParams.get('run')) || 1;
  const startedAt = Date.now();
  // The address Vercel Cron calls can be behind a login. The public one is not.
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin = host ? `https://${host}` : request.nextUrl.origin;
  after(async () => {
    const { more, ...summary } = await runCaptionJob(startedAt);
    console.log(`[Dev English] Caption job, run ${run}:`, JSON.stringify({ ...summary, more }));
    if (!more || run >= MAX_RUNS) return;
    const res = await fetch(`${origin}/api/dev-english/videos/captions/run?run=${run + 1}`, {
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.warn(`[Dev English] Caption job could not go on: HTTP ${res.status}`);
  });
  return NextResponse.json({ started: true, run }, { status: 202 });
}
