/**
 * Find the exact start and end of short passages inside podcast episodes.
 *
 *   node scripts/dev-english/align-clips.mjs <clips.json> [--check] [--out aligned.json]
 *
 * --check re-measures every clip with a second recogniser (Nova-3) and reports the difference.
 * It uses roughly 850 neurons per clip out of the 10,000 free per day, so use it on a few clips only.
 * Audio is only streamed for analysis, never written to disk.
 */
import fs from 'node:fs';
import { loadEnv, transcribe, transcribeNova, toWords } from './lib.mjs';
import { estimateStart, locatePassage, openMp3, timedTokens } from './align.mjs';

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const outPath = outAt >= 0 ? args[outAt + 1] : null;
const check = args.includes('--check');
const input = args.find((a, i) => !a.startsWith('--') && i !== outAt + 1) ?? args[0];
if (!input || input.startsWith('--')) {
  console.error('Cách dùng: node scripts/dev-english/align-clips.mjs <clips.json> [--check] [--out aligned.json]');
  process.exit(1);
}

const env = loadEnv();
const clips = JSON.parse(fs.readFileSync(input, 'utf-8'));
if (check) console.error(`--check sẽ tốn khoảng ${clips.length * 850} neuron trong hạn mức 10.000 mỗi ngày.`);
const PAD = 30;
const results = [];

for (const clip of clips) {
  try {
    const markdown = await (await fetch(clip.transcriptUrl)).text();
    const guess = estimateStart(markdown, clip.text.slice(0, 40));
    const expectedSeconds = (toWords(clip.text).length / 170) * 60;
    const mp3 = await openMp3(clip.audioUrl);

    // The sparse marks can be off by more than the padding, so widen until the passage is found.
    let found = null;
    let from = 0;
    let audio = null;
    for (const pad of [PAD, PAD * 3]) {
      from = Math.max(0, guess.time - pad);
      audio = await mp3.cut(from, guess.time + expectedSeconds + pad);
      const heard = await transcribe(env, audio);
      found = locatePassage(clip.text, timedTokens(heard.segments.flatMap((s) => s.words ?? []), from));
      if (found && found.matchRatio >= 0.8) break;
    }
    if (!found || found.matchRatio < 0.8) throw new Error(`chỉ khớp ${Math.round((found?.matchRatio ?? 0) * 100)}% số từ`);

    const row = {
      id: clip.id,
      start: Number(found.start.toFixed(2)),
      end: Number(found.end.toFixed(2)),
      matchRatio: Number(found.matchRatio.toFixed(2)),
      wordsPerMinute: Math.round(found.expectedCount / ((found.end - found.start) / 60)),
    };
    if (check) {
      const second = locatePassage(clip.text, timedTokens(await transcribeNova(env, audio), from));
      row.startDiff = second ? Number((second.start - found.start).toFixed(2)) : null;
      row.endDiff = second ? Number((second.end - found.end).toFixed(2)) : null;
      row.edges = `${found.firstMatched}/${found.expectedCount - 1 - found.lastMatched}`;
    }
    results.push({ ...clip, ...row });
    console.log(JSON.stringify(row));
  } catch (err) {
    console.log(JSON.stringify({ id: clip.id, error: err.message }));
    process.exitCode = 1;
  }
}
if (outPath) fs.writeFileSync(outPath, `${JSON.stringify(results, null, 2)}\n`);
