import type { Cue } from '../video/transcript';
import { fillGap, findGaps } from './gaps';
import { readFrames, type Frame } from './mp3';

/** Whisper on Cloudflare writes down a few minutes of an episode and gives the time of every word. */

const MODEL = '@cf/openai/whisper-large-v3-turbo';
/** Measured: 3 minutes of sound take about 10 seconds, 5 minutes about 30. */
export const PART_SECONDS = 180;
/** More than PART_SECONDS at 320 kbit/s, with room for a cover picture at the start of the file. */
const MAX_BYTES = 11 * 1024 * 1024;
const READ_AGAIN_BYTES = 1024 * 1024;
const SOUND_TIMEOUT_MS = 40_000;
const WHISPER_TIMEOUT_MS = 60_000;
/** For a stretch of less than a minute, which takes 2 or 3 seconds. */
const GAP_TIMEOUT_MS = 15_000;
const MAX_GAPS = 3;
/** Heard along with a gap, to find the place where the words go on. */
const GAP_LEAD_SECONDS = 1;
const GAP_TAIL_SECONDS = 8;
/** The next part starts a little before its first sentence: a decoder needs a few frames to get going. */
const LEAD_SECONDS = 0.2;

export class QuotaError extends Error {}

export interface Segment {
  text: string;
  start: number;
  end: number;
  words?: { word: string; start: number; end: number }[];
}

/**
 * The end of a part cuts through a sentence. That sentence is left to the next part, which starts right before it.
 * Times are in seconds from the start of the part; `next` is where the next one starts.
 */
export function keepWhole(segments: Segment[], seconds: number, isLast: boolean): { kept: Segment[]; next: number } {
  const last = segments.at(-1);
  const before = segments.at(-2);
  // A single long segment would be asked for again and again.
  if (isLast || !last || !before || last.start < seconds / 2) return { kept: segments, next: seconds };
  return { kept: segments.slice(0, -1), next: Math.max(before.end, last.start - LEAD_SECONDS) };
}

/** One cue per word, so sentences can be cut anywhere with the right times. */
export function toCues(segments: Segment[], offset: number): Cue[] {
  return segments.flatMap(({ text, start, end, words }) => {
    const cues: Cue[] = [];
    for (const word of words?.length ? words : [{ word: text, start, end }]) {
      const last = cues.at(-1);
      const said = word.word.trim();
      if (!said) continue;
      // A piece without a space in front belongs to the word before it: "on" and "-ramp", "7" and ".0".
      if (last && !/^\s/.test(word.word)) {
        last.text += said;
        last.end = Math.max(last.end, word.end + offset);
      } else cues.push({ text: said, start: word.start + offset, end: Math.max(word.end, word.start + 0.05) + offset });
    }
    return cues;
  });
}

async function readSound(url: string, from: number): Promise<{ bytes: Uint8Array; frames: Frame[]; isEnd: boolean }> {
  const abort = new AbortController();
  const res = await fetch(url, {
    headers: { Range: `bytes=${from}-${from + MAX_BYTES - 1}` },
    signal: AbortSignal.any([abort.signal, AbortSignal.timeout(SOUND_TIMEOUT_MS)]),
    cache: 'no-store',
  });
  // Past the end of the file.
  if (res.status === 416) return { bytes: new Uint8Array(), frames: [], isEnd: true };
  if (res.status !== 206 || !res.body) {
    abort.abort();
    throw new Error(`sound file answered HTTP ${res.status}`);
  }
  const total = Number(res.headers.get('content-range')?.split('/')[1]) || Infinity;
  const buffer = new Uint8Array(MAX_BYTES);
  let size = 0;
  let checked = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    buffer.set(chunk.subarray(0, MAX_BYTES - size), size);
    size = Math.min(MAX_BYTES, size + chunk.length);
    if (size - checked < READ_AGAIN_BYTES) continue;
    checked = size;
    const last = readFrames(buffer.subarray(0, size), from === 0).at(-1);
    // Enough was read. The rest of the file is not downloaded.
    if (last && last.time >= PART_SECONDS) break;
  }
  const isWhole = from + size >= total;
  abort.abort();
  const all = readFrames(buffer.subarray(0, size), from === 0);
  const frames = all.filter(({ time }) => time < PART_SECONDS);
  return { bytes: buffer.subarray(0, size), frames, isEnd: isWhole && frames.length === all.length };
}

/** Now and then Whisper gets stuck and writes the same few words over and over. */
export function isStuck(segments: Segment[]): boolean {
  const words = segments.flatMap(({ text }) => text.toLowerCase().match(/[a-z0-9']+/g) ?? []);
  return [1, 2, 3, 4, 5, 6].some((size) => {
    let same = 0;
    return words.some((word, at) => {
      same = at >= size && word === words[at - size] ? same + 1 : 0;
      // Said this often in a row: 8 times one word, 5 times a phrase.
      return same >= size * (size === 1 ? 7 : 4);
    });
  });
}

/** A prompt with names, capitals and punctuation makes Whisper write in the same way. Without it, whole minutes come without any. */
const buildPrompt = (about: string) => `${about.replace(/[.?!\s]*$/, '.')} Hello, everyone, and welcome to the show! Today, we have a few things to talk about. Let's get started, shall we?`;

async function askWhisper(sound: string, about: string, remember: boolean, timeout = WHISPER_TIMEOUT_MS): Promise<Segment[]> {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ audio: sound, language: 'en', initial_prompt: buildPrompt(about), condition_on_previous_text: remember }),
    signal: AbortSignal.timeout(timeout),
  });
  if (res.status === 429) throw new QuotaError('the daily share of Workers AI is used up');
  const body = (await res.json().catch(() => null)) as { success?: boolean; result?: { segments?: Segment[] }; errors?: unknown } | null;
  if (!res.ok || !body?.success) throw new Error(`Whisper HTTP ${res.status}: ${JSON.stringify(body?.errors)?.slice(0, 200)}`);
  return body.result?.segments ?? [];
}

/** Remembering what was said keeps the punctuation going, but it is also what makes Whisper get stuck. */
async function writeDown(sound: Uint8Array, about: string): Promise<Segment[]> {
  const audio = Buffer.from(sound).toString('base64');
  const segments = await askWhisper(audio, about, true);
  return isStuck(segments) ? askWhisper(audio, about, false) : segments;
}

/** Listens again where Whisper wrote nothing for a while. A failure leaves the words as they are. */
async function hearGaps(words: Cue[], until: number, bytes: Uint8Array, frames: Frame[], about: string): Promise<Cue[]> {
  const gaps = findGaps(words, until, MAX_GAPS);
  const answers = await Promise.allSettled(
    gaps.map(async ({ from, to }) => {
      const inside = frames.filter(({ time }) => time >= from - GAP_LEAD_SECONDS && time < to + GAP_TAIL_SECONDS);
      const sound = Buffer.from(bytes.slice(inside[0].from, inside.at(-1)!.to)).toString('base64');
      const segments = await askWhisper(sound, about, true, GAP_TIMEOUT_MS);
      return isStuck(segments) ? [] : toCues(segments, inside[0].time);
    })
  );
  return answers.reduce((all, answer, at) => {
    if (answer.status === 'fulfilled') return fillGap(all, answer.value, gaps[at]);
    console.warn('[Dev English] Cannot hear a gap again:', answer.reason);
    return all;
  }, words);
}

export interface Place {
  /** In the sound file. */
  byte: number;
  /** Seconds from the start of the episode. */
  time: number;
}

/** Writes down the next few minutes. `about` names the show and the episode, `next` is where to go on. */
export async function transcribePart(url: string, { byte, time }: Place, about: string): Promise<{ cues: Cue[]; next: Place; done: boolean }> {
  const { bytes, frames, isEnd } = await readSound(url, byte);
  const last = frames.at(-1);
  if (!last) {
    if (isEnd) return { cues: [], next: { byte, time }, done: true };
    throw new Error('no sound found in the file');
  }
  const seconds = last.time + last.seconds;
  const segments = await writeDown(bytes.slice(frames[0].from, last.to), about);
  const { kept, next } = keepWhole(segments, seconds, isEnd);
  const words = await hearGaps(toCues(kept, 0), Math.min(next, seconds), bytes, frames, about);
  const frame = frames.findLast((entry) => entry.time <= next && next < seconds);
  return {
    cues: words.map((word) => ({ ...word, start: word.start + time, end: word.end + time })),
    next: { byte: byte + (frame ? frame.from : last.to), time: time + (frame ? frame.time : seconds) },
    done: isEnd,
  };
}
