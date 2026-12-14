import net from 'node:net';
import { toWords } from './lib.mjs';

// Node gives each address only 250 ms to connect by default, too short for distant CDNs.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

const MAX_WORD_SECONDS = 0.6;
const BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

/** Size of a leading ID3v2 tag in bytes (0 when absent). Needs the first 10 bytes. */
export function id3Size(head) {
  if (head.toString('latin1', 0, 3) !== 'ID3') return 0;
  const size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9];
  return size + 10;
}

/** Read the first MP3 frame so a time can be mapped to a byte offset. */
export function readMp3Info(buf) {
  for (let i = 0; i + 4 < buf.length; i++) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) continue;
    const version = (buf[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2
    const layer = (buf[i + 1] >> 1) & 3; // 1 = Layer III
    const index = buf[i + 2] >> 4;
    if (layer !== 1 || version < 2 || index === 0 || index === 15) continue;
    const kbps = (version === 3 ? BITRATES_V1_L3 : BITRATES_V2_L3)[index];
    const frame = buf.toString('latin1', i, i + 200);
    return { frameOffset: i, kbps, vbr: frame.includes('Xing') || frame.includes('VBRI') };
  }
  throw new Error('Không tìm thấy frame MP3.');
}

export async function fetchRange(url, start, end, attempts = 3) {
  let res;
  for (let attempt = 1; !res; attempt++) {
    try {
      res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` }, signal: AbortSignal.timeout(180_000) });
    } catch (err) {
      if (attempt >= attempts) throw err;
    }
  }
  if (res.status !== 206) throw new Error(`Máy chủ không trả về đúng khoảng byte (HTTP ${res.status}).`);
  return Buffer.from(await res.arrayBuffer());
}

/** Returns a function that downloads the audio between two times, in seconds. CBR files only. */
export async function openMp3(url) {
  const tag = id3Size(await fetchRange(url, 0, 9));
  const info = readMp3Info(await fetchRange(url, tag, tag + 4095));
  if (info.vbr) throw new Error('File VBR: không quy đổi thời gian sang byte được.');
  const base = tag + info.frameOffset;
  const bytesPerSecond = (info.kbps * 1000) / 8;
  return {
    kbps: info.kbps,
    cut: (from, to) =>
      fetchRange(url, base + Math.floor(Math.max(0, from) * bytesPerSecond), base + Math.ceil(to * bytesPerSecond)),
  };
}

function toSeconds(stamp) {
  return stamp.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

/** Estimate when a passage starts, from the sparse [MM:SS] marks around it. */
export function estimateStart(markdown, passageStart) {
  const at = markdown.indexOf(passageStart);
  if (at < 0) throw new Error(`Không thấy đoạn "${passageStart}" trong transcript.`);
  const marks = [...markdown.matchAll(/\\\[((?:\d+:)?\d+:\d+(?:\.\d+)?)\\\]/g)].map((m) => ({
    at: m.index,
    time: toSeconds(m[1]),
  }));
  const before = marks.filter((m) => m.at <= at).pop() ?? { at: 0, time: 0 };
  const after = marks.find((m) => m.at > at);
  if (!after) return { time: before.time + (at - before.at) / 15, gap: 0 };
  const ratio = (at - before.at) / (after.at - before.at);
  return { time: before.time + ratio * (after.time - before.time), gap: after.time - before.time };
}

/**
 * Align expected words with recognised words (longest common subsequence).
 * Returns the matched index pairs, so small wording differences are tolerated.
 */
export function alignWords(expected, heard) {
  const rows = expected.length + 1;
  const cols = heard.length + 1;
  const table = new Uint16Array(rows * cols);
  for (let i = expected.length - 1; i >= 0; i--) {
    for (let j = heard.length - 1; j >= 0; j--) {
      table[i * cols + j] =
        expected[i] === heard[j]
          ? table[(i + 1) * cols + j + 1] + 1
          : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < expected.length && j < heard.length) {
    if (expected[i] === heard[j] && table[i * cols + j] === table[(i + 1) * cols + j + 1] + 1) pairs.push([i++, j++]);
    else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i++;
    else j++;
  }
  return pairs;
}

/** Split recogniser words into the same tokens as toWords, keeping their times. */
export function timedTokens(words, offset = 0) {
  return words.flatMap((w) =>
    toWords(w.word).map((token) => ({ token, start: w.start + offset, end: w.end + offset })),
  );
}

/** Keep the densest run of matches, dropping stray ones far from the passage. */
function densestWindow(pairs, span) {
  let best = [];
  for (let a = 0; a < pairs.length; a++) {
    const window = pairs.slice(a).filter(([, j]) => j < pairs[a][1] + span);
    if (window.length > best.length) best = window;
  }
  return best;
}

/** Find where a passage starts and ends inside timed tokens. */
export function locatePassage(passage, tokens) {
  const expected = toWords(passage);
  const span = Math.round(expected.length * 1.25);
  const rough = densestWindow(alignWords(expected, tokens.map((t) => t.token)), span);
  if (rough.length === 0) return null;

  // Common words ("I was") repeat nearby, so matching must hug the passage from both sides:
  // forward alignment takes the earliest match and gives a tight end,
  // reversed alignment takes the latest match and gives a tight start.
  const from = Math.max(0, rough[0][1] - rough[0][0] - 2);
  const to = rough.at(-1)[1] + (expected.length - 1 - rough.at(-1)[0]) + 3;
  const nearby = tokens.slice(from, to);
  const heard = nearby.map((t) => t.token);
  const pairs = alignWords(expected, heard);
  const last = pairs.at(-1);
  const [firstReversed] = alignWords([...expected].reverse(), [...heard].reverse()).slice(-1);
  const first = [expected.length - 1 - firstReversed[0], nearby.length - 1 - firstReversed[1]];
  return {
    // Recognisers stretch a word over the silence before it, so cap the first word's length.
    start: Math.max(nearby[first[1]].start, nearby[first[1]].end - MAX_WORD_SECONDS),
    end: nearby[last[1]].end,
    firstMatched: first[0],
    lastMatched: last[0],
    expectedCount: expected.length,
    matchRatio: pairs.length / expected.length,
  };
}
