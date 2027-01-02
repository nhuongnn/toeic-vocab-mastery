import { id3Size } from '../clip-audio';
import type { SoundFormat } from './mp4';

/**
 * Finds the sound frames in a piece of an MP3 file. A frame lasts a few hundredths of a second, so counting
 * them tells the exact time of every byte, also when the bitrate changes, without decoding anything.
 */

const BITRATES_1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const SAMPLE_RATES = [44_100, 48_000, 32_000];

export interface Frame {
  /** Position of its first byte, and of the byte after it. */
  from: number;
  to: number;
  /** Seconds from the start of the piece. */
  time: number;
  seconds: number;
}

function readHeader(bytes: Uint8Array, at: number): (SoundFormat & { size: number; seconds: number }) | null {
  if (at + 4 > bytes.length || bytes[at] !== 0xff || (bytes[at + 1] & 0xe0) !== 0xe0) return null;
  const version = (bytes[at + 1] >> 3) & 3; // 3 = MPEG 1, 2 = MPEG 2, 0 = MPEG 2.5
  const layer = (bytes[at + 1] >> 1) & 3; // 1 = layer III
  const bitrate = (version === 3 ? BITRATES_1 : BITRATES_2)[bytes[at + 2] >> 4];
  const base = SAMPLE_RATES[(bytes[at + 2] >> 2) & 3];
  if (version === 1 || layer !== 1 || !bitrate || !base) return null;
  const rate = base / (version === 3 ? 1 : version === 2 ? 2 : 4);
  const samples = version === 3 ? 1152 : 576;
  const padding = (bytes[at + 2] >> 1) & 1;
  const channels = bytes[at + 3] >> 6 === 3 ? 1 : 2;
  return { size: Math.floor(((samples / 8) * bitrate * 1000) / rate) + padding, seconds: samples / rate, rate, samples, channels };
}

/** Of the frame that starts at this byte. */
export function readFormat(bytes: Uint8Array, at: number): SoundFormat | null {
  const header = readHeader(bytes, at);
  return header && { rate: header.rate, samples: header.samples, channels: header.channels };
}

/** Encoders write "Info" in the first frame when the bitrate never changes, and "Xing" when it does. */
export const isConstant = (head: Uint8Array): boolean => String.fromCharCode(...head.subarray(0, 64)).includes('Info');

/** The first frame can hold facts about the file instead of sound. Players skip it. */
function isInfoFrame(bytes: Uint8Array, { from, to }: { from: number; to: number }): boolean {
  const text = String.fromCharCode(...bytes.subarray(from, Math.min(to, from + 48)));
  return text.includes('Xing') || text.includes('Info') || text.includes('VBRI');
}

/** All whole frames of a piece. `isStart` says that the piece is the start of the file. */
export function readFrames(bytes: Uint8Array, isStart: boolean): Frame[] {
  const frames: Frame[] = [];
  let at = isStart ? id3Size(bytes) : 0;
  let time = 0;
  while (at + 4 <= bytes.length) {
    const header = readHeader(bytes, at);
    // Two headers in a row: a single one can also be found by chance in the middle of the sound.
    const next = header && at + header.size + 4 <= bytes.length ? readHeader(bytes, at + header.size) : header;
    if (!header || (frames.length === 0 && !next)) {
      at += 1;
      continue;
    }
    if (at + header.size > bytes.length) break;
    const frame = { from: at, to: at + header.size, time, seconds: header.seconds };
    at = frame.to;
    if (isStart && frames.length === 0 && isInfoFrame(bytes, frame)) continue;
    frames.push(frame);
    time += header.seconds;
  }
  return frames;
}
