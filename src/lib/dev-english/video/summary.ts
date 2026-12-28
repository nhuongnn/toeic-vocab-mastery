import type { Summary, VideoLine, VideoSummary } from '@/types/dev-english';
import type { VideoPart } from './transcript';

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
