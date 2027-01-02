import type { Summary, VideoLine, VideoSummary } from '@/types/dev-english';
import { isEpisodeId } from '../podcast/episodes';
import { getOwnKey } from './own-parts';
import { splitParts, type VideoPart } from './transcript';
import { VIDEO_ID } from './youtube';

/** What the browser asks for and how the answer of the model is read. Shared by the route and the page. */

export const MAX_SUMMARY_PARTS = 150;
/** About three hours of fast speech. */
export const MAX_SUMMARY_LETTERS = 200_000;

export interface SummaryRequest {
  title: string;
  /** The words said in each part. */
  parts: string[];
  /** Also sum up all the parts together. */
  whole: boolean;
}

export interface SummaryAnswer {
  overall?: Summary;
  /** In the order asked for. Null where the model left one out. */
  parts: (Summary | null)[];
}

export const joinLines = (lines: VideoLine[], { from, to }: VideoPart) => lines.slice(from, to).map(({ text }) => text).join(' ');

export function readSummaryRequest(body: unknown): SummaryRequest | null {
  const { title, parts, whole } = (body ?? {}) as Record<string, unknown>;
  if (typeof title !== 'string' || typeof whole !== 'boolean' || !Array.isArray(parts)) return null;
  if (parts.length === 0 || parts.length > MAX_SUMMARY_PARTS) return null;
  if (!parts.every((text): text is string => typeof text === 'string' && text.trim() !== '')) return null;
  if (parts.reduce((sum, text) => sum + text.length, 0) > MAX_SUMMARY_LETTERS) return null;
  return { title: title.slice(0, 200), parts, whole };
}

export const isSummaryId = (id: unknown): id is string => typeof id === 'string' && (VIDEO_ID.test(id) || isEpisodeId(id));

/** What the summary is of, with the key of each part. Left out by older versions of the app. */
export function readSummarySource(body: unknown, count: number): { id: string; keys: string[] } | null {
  const { videoId, keys } = (body ?? {}) as Record<string, unknown>;
  if (!isSummaryId(videoId) || !Array.isArray(keys) || keys.length !== count) return null;
  return keys.every((key): key is string => typeof key === 'string') ? { id: videoId, keys } : null;
}

/** The browser sent exactly what is said in these captions. Otherwise its summary must not be shown to others. */
export function matchesCaptions(lines: VideoLine[], keys: string[], { parts, whole }: Pick<SummaryRequest, 'parts' | 'whole'>): boolean {
  if (whole) {
    const all = splitParts(lines);
    return all.length === parts.length && all.every((part, at) => getOwnKey(lines, part) === keys[at] && joinLines(lines, part) === parts[at]);
  }
  return parts.every((text, at) => {
    const [start, end] = keys[at].split('-').map(Number);
    const from = lines.findIndex((line) => line.start === start);
    const to = lines.findIndex((line, index) => index >= from && line.end === end) + 1;
    return from >= 0 && to > from && getOwnKey(lines, { from, to }) === keys[at] && joinLines(lines, { from, to }) === text;
  });
}

/** The answer when everything asked for is known already. */
export function findAnswer(known: VideoSummary, keys: string[], whole: boolean): SummaryAnswer | null {
  const parts = keys.map((key) => known.parts[key]);
  if (parts.some((part) => !part) || (whole && !known.overall)) return null;
  return { ...(whole && { overall: known.overall }), parts };
}

function readSummary(value: unknown): Summary | null {
  const { en, vi } = (value ?? {}) as Record<string, unknown>;
  return typeof en === 'string' && typeof vi === 'string' && en.trim() && vi.trim() ? { en: en.trim(), vi: vi.trim() } : null;
}

/** Parts are matched by their number, so one that was left out does not shift the others. Null when it is of no use. */
export function readSummaryAnswer(value: unknown, { parts, whole }: Pick<SummaryRequest, 'whole'> & { parts: unknown[] }): SummaryAnswer | null {
  const answer = (value ?? {}) as Record<string, unknown>;
  const rows = Array.isArray(answer.parts) ? (answer.parts as (Record<string, unknown> | null)[]) : [];
  const found = parts.map((_, at) => readSummary(rows.find((row) => Number(row?.part) === at + 1)));
  const overall = whole ? readSummary(answer.overall) : null;
  if (whole ? !overall : !found[0]) return null;
  return { ...(overall && { overall }), parts: found };
}

/** Adds an answer to what is known of the video. The keys are those of the parts that were asked for. */
export function addSummaries(current: VideoSummary, keys: string[], { overall, parts }: SummaryAnswer): VideoSummary {
  const added = keys.flatMap((key, at) => (parts[at] ? [[key, parts[at]] as const] : []));
  return { ...current, ...(overall && { overall }), parts: { ...current.parts, ...Object.fromEntries(added) } };
}
