import type { VideoLine } from '@/types/dev-english';
import type { VideoPart } from './transcript';

/**
 * Parts the learner chose. They are kept with the records of the ready-made parts, whose keys are 0, 1, 2…
 * An own part has its times as its key, "65.3-130.25", so it still fits when the captions are replaced.
 */
const OWN_KEY = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/;

export function getOwnKey(lines: VideoLine[], { from, to }: VideoPart): string {
  return `${lines[from].start}-${lines[to - 1].end}`;
}

/** Index of the line for which the time is nearest. */
function findNearest(lines: VideoLine[], time: number, edge: 'start' | 'end'): number {
  let best = 0;
  lines.forEach((line, at) => {
    if (Math.abs(line[edge] - time) < Math.abs(lines[best][edge] - time)) best = at;
  });
  return best;
}

/** The whole sentences between two times, at least one. */
export function pickLines(lines: VideoLine[], start: number, end: number): VideoPart {
  const from = findNearest(lines, start, 'start');
  return { from, to: Math.max(from, findNearest(lines, end, 'end')) + 1 };
}

/** The learner's own parts among these keys, in the order of the video. */
export function listOwnParts(lines: VideoLine[], keys: string[]): { key: string; part: VideoPart }[] {
  if (!lines.length) return [];
  return keys
    .flatMap((key) => {
      const times = key.match(OWN_KEY);
      return times ? [{ key, part: pickLines(lines, Number(times[1]), Number(times[2])) }] : [];
    })
    .sort((a, b) => a.part.from - b.part.from || a.part.to - b.part.to);
}

/** Seconds from "1:05", "1:02:05" or "65". Null for anything else. */
export function parseTime(text: string): number | null {
  const clean = text.trim();
  if (!/^\d+(?::\d{1,2}){0,2}$/.test(clean)) return null;
  return clean.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}
