import { NextResponse, after, type NextRequest } from 'next/server';
import { runPodcastJob } from '@/lib/dev-english/podcast/caption-job';

/** Seconds. The job plans its work to end before this. */
export const maxDuration = 300;

/** A run writes down some parts and starts the next one. This only stops a chain that would never end. */
const MAX_RUNS = 20;

/**
 * Vercel Schedules calls this at 22:00 in Vietnam (see vercel.json) and sends CRON_SECRET by itself.
 * The answer comes at once and the work goes on after it.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const read = (name: string) => Math.max(0, Number(request.nextUrl.searchParams.get(name)) || 0);
  const run = read('run') || 1;
  const startedAt = Date.now();
  // The address Vercel Schedules calls can be behind a login. The public one is not.
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin = host ? `https://${host}` : request.nextUrl.origin;
  after(async () => {
    const summary = await runPodcastJob(startedAt, read('used'));
    console.log(`[Dev English] Podcast job, run ${run}:`, JSON.stringify(summary));
    if (!summary.more || run >= MAX_RUNS) return;
    const res = await fetch(`${origin}/api/dev-english/podcasts/captions/run?run=${run + 1}&used=${summary.used}`, {
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.warn(`[Dev English] Podcast job could not go on: HTTP ${res.status}`);
  });
  return NextResponse.json({ started: true, run }, { status: 202 });
}
