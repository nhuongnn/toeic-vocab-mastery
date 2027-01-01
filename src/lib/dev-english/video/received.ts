import type { VideoLine, VideoTranscript } from '@/types/dev-english';

/** Captions that the Android app got from YouTube and sends here. YouTube answers a phone, but not the deployed site. */

/** A video of 4 hours has about 5,000. */
const MAX_LINES = 20_000;
const MAX_LINE_LENGTH = 1000;
const MAX_NAME_LENGTH = 300;
const MAX_SECONDS = 24 * 60 * 60;

const isTime = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= MAX_SECONDS;
const readName = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, MAX_NAME_LENGTH) : '');

/** Null when this cannot be captions of YouTube. What AI wrote or a learner pasted is refused too. */
export function readReceived(videoId: string, body: unknown): VideoTranscript | null {
  if (!body || typeof body !== 'object') return null;
  const { title, author, duration, source, lines } = body as Record<string, unknown>;
  if (source !== 'manual' && source !== 'auto') return null;
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > MAX_LINES) return null;
  const read: VideoLine[] = [];
  for (const line of lines as unknown[]) {
    const { text, start, end } = (line ?? {}) as Record<string, unknown>;
    if (typeof text !== 'string' || !text.trim() || text.length > MAX_LINE_LENGTH) return null;
    if (!isTime(start) || !isTime(end) || end < start || start < (read.at(-1)?.start ?? 0)) return null;
    read.push({ text: text.trim(), start, end });
  }
  const length = isTime(duration) && duration > 0 ? duration : read[read.length - 1].end;
  return { videoId, title: readName(title), author: readName(author), duration: Math.ceil(length), source, lines: read };
}
