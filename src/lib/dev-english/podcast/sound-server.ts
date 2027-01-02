import { unstable_cache } from 'next/cache';
import { id3Size } from '../clip-audio';
import { isConstant, readFormat, readFrames } from './mp3';
import { buildMp4Header, type SoundFormat } from './mp4';

/** Finds every frame of a sound file with a changing bitrate, so that it can be sent as an MP4. */

const HEAD_BYTES = 4096;
/** The site sends each connection about 200 KB a second. */
const CONNECTIONS = 8;
const HEAD_TIMEOUT_MS = 10_000;
const FILE_TIMEOUT_MS = 110_000;
const KEEP_SECONDS = 90 * 24 * 60 * 60;
const MAX_IN_MEMORY = 4;

interface Index {
  /** Bytes of the file. */
  total: number;
  /** Where the first frame starts. */
  start: number;
  format: SoundFormat;
  /** Two bytes for the size of each frame, as base64. */
  sizes: string;
}

export interface Sound {
  total: number;
  start: number;
  header: Buffer;
  /** Of the frames together. */
  bytes: number;
}

export async function fetchPiece(url: string, from: number, to: number, signal: AbortSignal): Promise<{ res: Response; total: number }> {
  const res = await fetch(url, { headers: { Range: `bytes=${from}-${to}` }, signal, cache: 'no-store' });
  const total = Number(res.headers.get('content-range')?.split('/')[1]);
  if (res.status !== 206 || !total) {
    await res.body?.cancel();
    throw new Error(`sound file answered HTTP ${res.status}`);
  }
  return { res, total };
}

const toBytes = async (piece: Promise<{ res: Response }>) => new Uint8Array(await (await piece).res.arrayBuffer());

/** Null for a file with a constant bitrate, in which browsers find every moment by themselves. */
async function readIndex(url: string): Promise<Index | null> {
  const headSignal = AbortSignal.timeout(HEAD_TIMEOUT_MS);
  const first = await fetchPiece(url, 0, HEAD_BYTES - 1, headSignal);
  const { total } = first;
  let head = new Uint8Array(await first.res.arrayBuffer());
  const tag = id3Size(head);
  if (tag > 0) head = await toBytes(fetchPiece(url, tag, tag + HEAD_BYTES - 1, headSignal));
  if (isConstant(head)) return null;

  const size = Math.ceil(total / CONNECTIONS);
  const signal = AbortSignal.timeout(FILE_TIMEOUT_MS);
  const pieces = await Promise.all(
    Array.from({ length: CONNECTIONS }, (_, at) => toBytes(fetchPiece(url, at * size, Math.min(total, (at + 1) * size) - 1, signal)))
  );
  const file = Buffer.concat(pieces);
  const frames = readFrames(file, true);
  const format = frames.length > 0 && readFormat(file, frames[0].from);
  if (!format) throw new Error('no sound found in the file');
  if (frames.some(({ from }, at) => at > 0 && from !== frames[at - 1].to)) throw new Error('something else between the frames');
  const sizes = Buffer.alloc(frames.length * 2);
  frames.forEach(({ from, to }, at) => sizes.writeUInt16LE(to - from, at * 2));
  return { total, start: frames[0].from, format, sizes: sizes.toString('base64') };
}

const readKeptIndex = unstable_cache(readIndex, ['dev-english-sound-index'], { revalidate: KEEP_SECONDS });

async function loadSound(url: string): Promise<Sound | null> {
  const index = await readKeptIndex(url);
  if (!index) return null;
  const packed = Buffer.from(index.sizes, 'base64');
  const sizes = Uint16Array.from({ length: packed.length / 2 }, (_, at) => packed.readUInt16LE(at * 2));
  return { total: index.total, start: index.start, header: buildMp4Header(sizes, index.format), bytes: sizes.reduce((sum, size) => sum + size, 0) };
}

/** A browser asks for the same file many times in a row, and the first time several requests can come together. */
const loaded = new Map<string, Promise<Sound | null>>();

export function getSound(url: string): Promise<Sound | null> {
  const known = loaded.get(url);
  if (known) return known;
  const sound = loadSound(url);
  loaded.set(url, sound);
  sound.catch(() => loaded.delete(url));
  if (loaded.size > MAX_IN_MEMORY) loaded.delete(loaded.keys().next().value!);
  return sound;
}
