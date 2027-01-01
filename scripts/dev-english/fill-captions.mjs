/**
 * Stores YouTube's own captions for every listed video that has none yet, of any age and without AI, and
 * puts them in place of captions that AI wrote.
 * Run it on the learner's machine, because YouTube refuses Vercel:
 *   npm run captions:fill              (add "-- --dry-run" to only list the videos)
 */
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

process.loadEnvFile(fileURLToPath(new URL('../../.env.local', import.meta.url)));
// Supabase wants a WebSocket class to exist, which Node 20 lacks. Nothing here opens one.
globalThis.WebSocket ??= class {};
const jiti = createJiti(import.meta.url, { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } });
const { readVideos } = await jiti.import('../../src/lib/dev-english/video/caption-job.ts');
const { askForTranscript } = await jiti.import('../../src/lib/dev-english/video/captions-server.ts');
const { listAiTranscripts, readCaptionSources, shareTranscript } = await jiti.import('../../src/lib/dev-english/video/shared-transcripts.ts');

/** YouTube started to refuse after about 30 videos in 90 seconds. */
const PAUSE_MS = 4000;
const REST_MS = 60_000;
const MAX_REFUSALS = 3;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const videos = [...new Map((await readVideos()).map((video) => [video.id, video])).values()];
const sources = await readCaptionSources(videos.map(({ id }) => id));
const byAi = await listAiTranscripts();
if (!sources || !byAi) throw new Error('Cannot read which videos have captions');
const missing = videos.filter(({ id }) => !sources[id]).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
console.log(`${videos.length} videos listed, ${missing.length} without captions, ${byAi.length} with captions by AI`);

const count = { stored: 0, none: 0, failed: 0 };
let refusals = 0;
for (const { id, title, author, publishedAt } of [...missing, ...byAi]) {
  const name = `${id} ${publishedAt?.slice(0, 10) ?? '(by AI)'} ${author}: ${title}`;
  if (process.argv.includes('--dry-run')) {
    console.log(name);
    continue;
  }
  const { transcript, refused } = await askForTranscript(id);
  if (transcript?.lines.length) {
    const stored = await shareTranscript(transcript);
    count[stored ? 'stored' : 'failed']++;
    console.log(stored ? `stored (${transcript.source}, ${transcript.lines.length} lines)` : 'NOT STORED', name);
    refusals = 0;
  } else if (transcript && !refused) {
    count.none++;
    console.log('no English captions', name);
  } else {
    count.failed++;
    console.log('REFUSED', name);
    if (++refusals >= MAX_REFUSALS) {
      console.log('YouTube keeps refusing. Run this again later: it goes on with what is missing.');
      break;
    }
    await wait(REST_MS);
  }
  await wait(PAUSE_MS);
}
console.log(JSON.stringify(count));
if (count.failed) process.exitCode = 1;
