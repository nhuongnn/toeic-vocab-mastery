import type { ListeningClip } from '@/types/dev-english';

const PAD_SECONDS = 1;

export interface LoadedClip {
  /** Blob URL holding only the needed part of the episode. */
  src: string;
  /** Episode time at which that part starts, in seconds. */
  offset: number;
}

const loaded = new Map<string, Promise<LoadedClip>>();

/** Size of a leading ID3v2 tag (cover art and so on) in bytes, 0 when absent. */
export function id3Size(head: Uint8Array): number {
  if (head.length < 10 || String.fromCharCode(head[0], head[1], head[2]) !== 'ID3') return 0;
  return ((head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]) + 10;
}

/** Bytes that hold a time span of a constant-bitrate MP3. */
export function getByteRange(tagSize: number, kbps: number, from: number, to: number): { first: number; last: number } {
  const bytesPerSecond = (kbps * 1000) / 8;
  return { first: tagSize + Math.floor(from * bytesPerSecond), last: tagSize + Math.ceil(to * bytesPerSecond) };
}

async function fetchBytes(url: string, first: number, last: number): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(url, { headers: { Range: `bytes=${first}-${last}` }, signal: AbortSignal.timeout(60_000) });
  // 200 would be the whole episode, 60 MB or more.
  if (res.status !== 206) {
    await res.body?.cancel();
    throw new Error(`expected a partial response, got HTTP ${res.status}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function download({ audioUrl, kbps, lines }: ListeningClip): Promise<LoadedClip> {
  const offset = Math.max(0, lines[0].start - PAD_SECONDS);
  const end = lines[lines.length - 1].end + PAD_SECONDS;
  const tagSize = id3Size(await fetchBytes(audioUrl, 0, 9));
  const { first, last } = getByteRange(tagSize, kbps, offset, end);
  const bytes = await fetchBytes(audioUrl, first, last);
  return { src: URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })), offset };
}

/**
 * Fetch just the clip, about 1 MB, instead of letting the browser seek inside the episode:
 * Chrome lands up to 6.6 seconds away from the requested time in these files.
 */
export function loadClip(clip: ListeningClip): Promise<LoadedClip> {
  const existing = loaded.get(clip.id);
  if (existing) return existing;
  const request = download(clip).catch((err: unknown) => {
    loaded.delete(clip.id);
    throw err;
  });
  loaded.set(clip.id, request);
  return request;
}
