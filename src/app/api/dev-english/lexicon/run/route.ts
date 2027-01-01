import { NextResponse, after, type NextRequest } from 'next/server';
import { runLexiconJob } from '@/lib/dev-english/lexicon/job';

/** Seconds. The job plans its work to end before this. */
export const maxDuration = 300;

/** A run that did not get through all videos starts the next one. This only stops a chain that would never end. */
const MAX_RUNS = 10;

/** Vercel Schedules calls this every hour: see vercel.json, and the caption job, which works the same way. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const run = Number(request.nextUrl.searchParams.get('run')) || 1;
  const startedAt = Date.now();
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin = host ? `https://${host}` : request.nextUrl.origin;
  after(async () => {
    try {
      const summary = await runLexiconJob(startedAt, run);
      console.log(`[Dev English] Lexicon job, run ${run}:`, JSON.stringify(summary));
      if (!summary.more || run >= MAX_RUNS) return;
      const res = await fetch(`${origin}/api/dev-english/lexicon/run?run=${run + 1}`, {
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) console.warn(`[Dev English] Lexicon job could not go on: HTTP ${res.status}`);
    } catch (err) {
      console.warn('[Dev English] Lexicon job failed:', err instanceof Error ? err.message : err);
    }
  });
  return NextResponse.json({ started: true, run }, { status: 202 });
}
