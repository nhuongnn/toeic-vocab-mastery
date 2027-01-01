import type { VideoLine } from '@/types/dev-english';
import { generateContentGemini, getGeminiApiKey, getGeminiModel } from '@/lib/ai/gemini-provider';
import { cuesToLines, type Cue } from './transcript';

/** Gemini reads public YouTube videos through Google's own servers, so it works where YouTube refuses ours. */

export const MAX_AI_SECONDS = 60 * 60;
/**
 * Gemini loses track of the time in long parts: it was a minute or more off in parts of 9 minutes, and in one
 * of 4.6 minutes it slowly fell 10 seconds behind.
 */
const PART_SECONDS = 120;
/** Every part is asked for at least twice, and about 50 requests fit into one run. Longer videos get longer parts. */
const MAX_PARTS = 20;
/** Parts asked for at the same time. More would run into the limit of requests a minute. */
const PARALLEL = 3;
/** For each model tried. A part normally takes about 5 seconds. */
const REQUEST_TIMEOUT_MS = 20_000;
/** Free Gemini accounts may send 15 requests a minute. */
const REQUESTS_A_MINUTE = 14;
const RETRY_AFTER_MS = 10_000;
/** No request starts later than this, so the last one ends before the route's 300 seconds are over. */
const LAST_START_MS = 185_000;
/** Rows with impossible times that a part may have. More means the other times are wrong too. */
const MAX_BAD_ROWS = 0.1;
/** Nobody speaks this fast. Rows like that got their times after Gemini lost track. */
const MAX_WORDS_A_SECOND = 8;
/** One can be a start time that is a little off. */
const MAX_CRAMMED_ROWS = 1;
/** Answers asked for, at most, until two of them agree. */
const MAX_ANSWERS = 4;
const SAME_TIME_SECONDS = 1.5;
const ENOUGH_AGREEMENT = 0.9;
/** Below this nobody can tell which answer has the right times. No captions are better than wrong ones. */
const LEAST_AGREEMENT = 0.5;

const PROMPT = `Transcribe the English speech of this video word for word. Do not summarise, translate or skip anything.
Write one sentence per line, at most 20 words, as: start time in the video, a space, a vertical bar, a space, the sentence.
Example:
1:05.3 | So let's take a look at how it works.
Write nothing else. If nobody speaks, write NONE.`;

const ROW = /^\W*((?:\d+:)?\d{1,3}:\d{1,2}(?:\.\d+)?)\W*\|\s*(.+)$/;
const SILENCE = /^\W*NONE\W*$/;
/** Slower than almost anybody speaks, so a pause after a sentence does not become a part of it. */
const SECONDS_PER_LETTER = 0.09;

const readRows = (answer: string) =>
  answer.split('\n').flatMap((row) => {
    const match = row.trim().match(ROW);
    // Gemini also writes NONE with a time, for a pause between two sentences.
    if (!match || SILENCE.test(match[2])) return [];
    const start = match[1].split(':').reduce((total, part) => total * 60 + Number(part), 0);
    return [{ text: match[2].trim(), start }];
  });

/** Reads the answer for the part between two times. Rows with impossible times are dropped. */
export function parseAiRows(answer: string, from: number, to: number): Cue[] {
  const rows = readRows(answer);
  // Times are normally counted from the start of the video, but the model may count from the start of the part.
  const isRelative = from > 0 && rows.length > 0 && rows.every(({ start }) => start < from - 1);
  let last = from - 1;
  const kept = rows
    .map((row) => ({ ...row, start: isRelative ? row.start + from : row.start }))
    .filter(({ start }) => {
      if (start < last || start > to) return false;
      last = start;
      return true;
    });
  return kept.map((row, at) => ({
    ...row,
    end: Math.max(row.start + 0.3, Math.min(kept[at + 1]?.start ?? to, row.start + 0.6 + row.text.length * SECONDS_PER_LETTER)),
  }));
}

/** Several sentences squeezed into a moment: the times around them are wrong too. */
export function isCrammed(cues: Cue[]): boolean {
  const crammed = cues.slice(0, -1).filter(({ text, start }, at) => {
    const count = wordsOf(text).length;
    return count >= 4 && count > (cues[at + 1].start - start) * MAX_WORDS_A_SECOND;
  });
  return crammed.length > MAX_CRAMMED_ROWS;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const sentAt: number[] = [];

/** Waits until one more request fits into the limit. */
async function waitForTurn(): Promise<void> {
  for (;;) {
    const now = Date.now();
    while (sentAt.length && now - sentAt[0] >= 60_000) sentAt.shift();
    if (sentAt.length < REQUESTS_A_MINUTE) {
      sentAt.push(now);
      return;
    }
    await wait(sentAt[0] + 60_000 - now);
  }
}

async function askForPart(videoId: string, from: number, to: number): Promise<Cue[] | null> {
  const answer = await generateContentGemini({
    contents: [
      {
        role: 'user',
        parts: [
          {
            fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}` },
            // The picture hardly matters here: few frames keep the request small.
            videoMetadata: { fps: 0.1, startOffset: `${from}s`, endOffset: `${to}s` },
          },
          { text: PROMPT },
        ],
      },
    ],
    config: { temperature: 0, maxOutputTokens: 30_000, httpOptions: { timeout: REQUEST_TIMEOUT_MS } },
  });
  const cues = parseAiRows(answer, from, to);
  const count = readRows(answer).length;
  if (count === 0 && /\bNONE\W*$/i.test(answer)) return [];
  return count > 0 && cues.length >= count * (1 - MAX_BAD_ROWS) && !isCrammed(cues) ? cues : null;
}

const wordsOf = (text: string) => text.toLowerCase().match(/[a-z0-9']+/g) ?? [];

/** Share of the sentences in `a` that `b` puts at the same time, from 0 to 1. */
export function agreement(a: Cue[], b: Cue[]): number {
  const words = b.flatMap(({ text, start, end }) => {
    const list = wordsOf(text);
    return list.map((word, at) => ({ word, time: start + ((end - start) * at) / list.length }));
  });
  let same = 0;
  let compared = 0;
  for (const { text, start } of a) {
    const opening = wordsOf(text).slice(0, 4);
    if (opening.length < 3) continue;
    compared++;
    if (
      words.some(
        ({ time }, at) =>
          Math.abs(time - start) <= SAME_TIME_SECONDS && opening.every((word, offset) => words[at + offset]?.word === word),
      )
    ) {
      same++;
    }
  }
  return compared ? same / compared : Number(a.length === b.length);
}

/**
 * Now and then a whole part comes back several seconds off, which its own times do not show. Such a mistake
 * rarely comes twice, so an answer counts once another one agrees with it.
 */
async function transcribePart(videoId: string, from: number, to: number, stopAt: number): Promise<Cue[]> {
  const answers: Cue[][] = [];
  let best: { cues: Cue[]; score: number } | null = null;
  const ask = async () => {
    let cues: Cue[] | null = null;
    for (;;) {
      await waitForTurn();
      if (Date.now() > stopAt) return;
      try {
        cues = await askForPart(videoId, from, to);
        break;
      } catch (err) {
        console.warn('[Dev English] AI captions, trying again:', err instanceof Error ? err.message.slice(0, 200) : err);
        await wait(RETRY_AFTER_MS);
      }
    }
    if (!cues) return;
    for (const other of answers) {
      const score = agreement(cues, other);
      if (!best || score > best.score) best = { cues, score };
    }
    answers.push(cues);
  };
  await Promise.all([ask(), ask()]);
  const bestScore = () => (best as { score: number } | null)?.score ?? 0;
  for (let asked = 2; asked < MAX_ANSWERS && bestScore() < ENOUGH_AGREEMENT; asked++) await ask();
  const chosen = (best as { cues: Cue[] } | null)?.cues;
  if (!chosen || bestScore() < LEAST_AGREEMENT) throw new Error(`no usable times between ${from} and ${to} seconds`);
  if (bestScore() < ENOUGH_AGREEMENT) {
    console.warn(`[Dev English] AI captions of ${videoId}, ${from}-${to} s: answers agree only ${Math.round(bestScore() * 100)}%`);
  }
  return chosen;
}

export function splitSeconds(duration: number): { from: number; to: number }[] {
  const count = Math.min(MAX_PARTS, Math.max(1, Math.ceil(duration / PART_SECONDS)));
  const size = Math.ceil(duration / count);
  return Array.from({ length: count }, (_, at) => ({ from: at * size, to: Math.min(duration, (at + 1) * size) }));
}

/** How long the captions of a video normally take. */
export function estimateAiMs(duration: number): number {
  return 20_000 + (splitSeconds(duration).length * 2 * 60_000) / REQUESTS_A_MINUTE;
}

/** Gemini counts sound as 32 tokens a second. */
const AUDIO_TOKENS_A_SECOND = 32;

/** The length of a video, for when YouTube does not tell it. Counting tokens costs nothing. */
export async function measureSeconds(videoId: string): Promise<number> {
  // Not through the SDK: it leaves out how many of the tokens are sound.
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${getGeminiModel()}:countTokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getGeminiApiKey() },
    body: JSON.stringify({
      contents: [
        { parts: [{ fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}` }, videoMetadata: { fps: 0.1 } }] },
      ],
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`cannot tell the length of the video: HTTP ${res.status}`);
  const { promptTokensDetails } = (await res.json()) as { promptTokensDetails?: { modality?: string; tokenCount?: number }[] };
  const tokens = promptTokensDetails?.find(({ modality }) => modality === 'AUDIO')?.tokenCount ?? 0;
  if (!tokens) throw new Error('cannot tell the length of the video');
  return Math.floor(tokens / AUDIO_TOKENS_A_SECOND);
}

/** All or nothing: captions with a hole in the middle would look finished. */
export async function transcribeWithAi(videoId: string, duration: number, stopAt = Date.now() + LAST_START_MS): Promise<VideoLine[]> {
  const parts = splitSeconds(duration);
  const done: Cue[][] = new Array(parts.length);
  let next = 0;
  const work = async () => {
    while (next < parts.length) {
      const at = next++;
      const { from, to } = parts[at];
      done[at] = await transcribePart(videoId, from, to, stopAt);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, parts.length) }, work));
  return cuesToLines(done.flat());
}
