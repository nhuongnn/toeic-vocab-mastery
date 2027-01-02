/**
 * An MP4 file around the frames of an MP3. The index of an MP3 with a changing bitrate has only 100 entries, which
 * are up to 11 seconds off, so a browser plays another moment than the one it shows after a jump. An MP4 lists
 * every frame. The sound itself stays as it is.
 */

export interface SoundFormat {
  /** Samples per second. */
  rate: number;
  /** In one frame. */
  samples: number;
  channels: number;
}

const FRAMES_PER_CHUNK = 50;

function ints(...values: number[]): Buffer {
  const bytes = Buffer.alloc(values.length * 4);
  values.forEach((value, at) => bytes.writeUInt32BE(value, at * 4));
  return bytes;
}

function shorts(...values: number[]): Buffer {
  const bytes = Buffer.alloc(values.length * 2);
  values.forEach((value, at) => bytes.writeUInt16BE(value, at * 2));
  return bytes;
}

const box = (type: string, ...content: Buffer[]): Buffer => {
  const body = Buffer.concat(content);
  return Buffer.concat([ints(body.length + 8), Buffer.from(type, 'latin1'), body]);
};
const describe = (tag: number, ...content: Buffer[]): Buffer => {
  const body = Buffer.concat(content);
  return Buffer.concat([Buffer.from([tag, body.length]), body]);
};
const zeros = (size: number) => Buffer.alloc(size);

const MATRIX = ints(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
const MP3 = 0x6b;

/** Everything in front of the frames. `sizes` has the bytes of each frame, which follow without gaps. */
export function buildMp4Header(sizes: ArrayLike<number>, { rate, samples, channels }: SoundFormat): Buffer {
  const count = sizes.length;
  const duration = count * samples;
  const chunks: number[] = [];
  let bytes = 0;
  for (let at = 0; at < count; at++) {
    if (at % FRAMES_PER_CHUNK === 0) chunks.push(bytes);
    bytes += sizes[at];
  }
  const rest = count % FRAMES_PER_CHUNK;
  const perChunk = [1, FRAMES_PER_CHUNK, 1, ...(rest ? [chunks.length, rest, 1] : [])];
  const bitrate = Math.round((bytes * 8 * rate) / duration);

  const decoder = describe(4, Buffer.from([MP3, 0x15, 0, 0, 0]), ints(320_000, bitrate));
  const esds = box('esds', ints(0), describe(3, Buffer.from([0, 1, 0]), decoder, describe(6, Buffer.from([2]))));
  const mp4a = box('mp4a', zeros(6), shorts(1), zeros(8), shorts(channels, 16, 0, 0), ints(rate * 0x10000), esds);

  const build = (start: number) => {
    const table = box(
      'stbl',
      box('stsd', ints(0, 1), mp4a),
      box('stts', ints(0, 1, count, samples)),
      box('stsc', ints(0, perChunk.length / 3, ...perChunk)),
      box('stsz', ints(0, 0, count), ints(...Array.from(sizes))),
      box('stco', ints(0, chunks.length), ints(...chunks.map((chunk) => start + chunk)))
    );
    const media = box(
      'mdia',
      box('mdhd', ints(0, 0, 0, rate, duration, 0x55c40000)),
      box('hdlr', ints(0, 0), Buffer.from('soun'), zeros(13)),
      box('minf', box('smhd', ints(0, 0)), box('dinf', box('dref', ints(0, 1), box('url ', ints(1)))), table)
    );
    const track = box('trak', box('tkhd', ints(3, 0, 0, 1, 0, duration, 0, 0), shorts(0, 0, 0x100, 0), MATRIX, ints(0, 0)), media);
    const movie = box('mvhd', ints(0, 0, 0, rate, duration, 0x10000), shorts(0x100), zeros(10), MATRIX, zeros(24), ints(2));
    return Buffer.concat([
      box('ftyp', Buffer.from('isom'), ints(512), Buffer.from('isommp41')),
      box('moov', movie, track),
      ints(bytes + 8),
      Buffer.from('mdat'),
    ]);
  };
  // The places of the frames do not change the size of the header.
  return build(build(0).length);
}

/** The bytes asked for, end included. Null when there are none. Without a Range header it is the whole file. */
export function readRange(header: string | null, size: number): { from: number; to: number } | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return { from: 0, to: size - 1 };
  const from = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const to = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return from <= to ? { from, to } : null;
}
