/** Cuts the samples of the AI voice into short files, so that playing starts while the rest is being made. */

export const SAMPLE_RATE = 24_000;
export const BYTES_PER_SECOND = SAMPLE_RATE * 2;

const FIRST_S = 4;
const LONGEST_S = 20;
/** Each file has to be ready before the one ahead of it ends, also at double speed. */
const GROWTH = 1.6;
/** How far to look for a pause between words. */
const SEARCH_S = 4;
const FRAME = SAMPLE_RATE / 50;
/** Frames of 20 ms: a pause this long is not inside a word. */
const PAUSE_FRAMES = 10;

/** The middle of the quietest stretch between two places, in samples. */
function findPause(samples: Int16Array, from: number, to: number): number {
  const frames: number[] = [];
  for (let at = from; at + FRAME <= to; at += FRAME) {
    let sum = 0;
    for (let index = at; index < at + FRAME; index++) sum += Math.abs(samples[index]);
    frames.push(sum / FRAME);
  }
  let best = 0;
  let quietest = Infinity;
  for (let at = 0; at + PAUSE_FRAMES <= frames.length; at++) {
    const loudness = Math.max(...frames.slice(at, at + PAUSE_FRAMES));
    if (loudness < quietest) [best, quietest] = [at, loudness];
  }
  return from + (best + PAUSE_FRAMES / 2) * FRAME;
}

/** Give it bytes as they arrive. It answers with the pieces that are ready, always whole samples. */
export function createSlicer() {
  let waiting = new Uint8Array(0);
  let seconds = FIRST_S;
  return {
    push(bytes: Uint8Array): Uint8Array<ArrayBuffer>[] {
      const joined = new Uint8Array(waiting.length + bytes.length);
      joined.set(waiting);
      joined.set(bytes, waiting.length);
      waiting = joined;
      const pieces: Uint8Array<ArrayBuffer>[] = [];
      while (waiting.length >= (seconds + SEARCH_S / 2) * BYTES_PER_SECOND) {
        const samples = new Int16Array(waiting.buffer, 0, Math.floor(waiting.length / 2));
        const middle = seconds * SAMPLE_RATE;
        const reach = (Math.min(SEARCH_S, seconds) * SAMPLE_RATE) / 2;
        const end = findPause(samples, middle - reach, middle + reach) * 2;
        pieces.push(waiting.slice(0, end));
        waiting = waiting.slice(end);
        seconds = Math.min(LONGEST_S, seconds * GROWTH);
        seconds = Math.round(seconds * 50) / 50;
      }
      return pieces;
    },
    end: (): Uint8Array<ArrayBuffer>[] => (waiting.length >= 2 ? [waiting.slice(0, waiting.length - (waiting.length % 2))] : []),
  };
}

export function toWav(samples: Uint8Array<ArrayBuffer>): Blob {
  const head = new DataView(new ArrayBuffer(44));
  const write = (at: number, text: string) => [...text].forEach((letter, index) => head.setUint8(at + index, letter.charCodeAt(0)));
  write(0, 'RIFF');
  head.setUint32(4, 36 + samples.length, true);
  write(8, 'WAVEfmt ');
  head.setUint32(16, 16, true);
  head.setUint16(20, 1, true);
  head.setUint16(22, 1, true);
  head.setUint32(24, SAMPLE_RATE, true);
  head.setUint32(28, BYTES_PER_SECOND, true);
  head.setUint16(32, 2, true);
  head.setUint16(34, 16, true);
  write(36, 'data');
  head.setUint32(40, samples.length, true);
  return new Blob([head.buffer, samples], { type: 'audio/wav' });
}
