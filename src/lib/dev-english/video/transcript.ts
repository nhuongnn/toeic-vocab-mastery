import type { VideoLine } from '@/types/dev-english';

/** Turns captions into sentences short enough to repeat. Captions are cut to fit the screen, not by meaning. */

interface TimedWord {
  text: string;
  start: number;
  end: number;
  /** Follows another word of the same caption. Its time is then an estimate, so it says nothing about pauses. */
  joined: boolean;
}

export interface Cue {
  text: string;
  start: number;
  end: number;
}

/** Longer sentences are cut at a natural place. */
const MAX_WORDS = 16;
const MIN_WORDS = 3;
/** Silence that ends a sentence when automatic captions have no punctuation. */
const PAUSE_SECONDS = 1.3;
const SENTENCE_END = /[.?!…]["')\]]*$/;
const ABBREVIATION = /^(?:mr|mrs|ms|dr|vs|etc|e\.g|i\.e|st|no|approx)\.$/i;
const JOINERS = new Set(['and', 'but', 'so', 'because', 'which', 'that', 'when', 'if', 'where', 'while', 'then', 'or']);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Drops tags, speaker marks and sound descriptions such as [Music]. */
function cleanCaption(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:#(\d+)|(\w+));/g, (whole, code: string, name: string) =>
      code ? String.fromCodePoint(Number(code)) : (ENTITIES[name] ?? whole)
    )
    .replace(/\[[^\]]*\]|♪/g, ' ')
    .replace(/>>+/g, ' ')
    .replace(/[\s\u200b]+/g, ' ')
    .trim();
}

/** Longer words take longer to say, so time is shared out by letters. */
function spreadWords({ text, start, end }: Cue): TimedWord[] {
  const words = cleanCaption(text).split(' ').filter(Boolean);
  const total = words.reduce((sum, word) => sum + word.length + 1, 0);
  let passed = 0;
  const timeAt = (letters: number) => start + ((end - start) * letters) / total;
  return words.map((word, index) => {
    const from = passed;
    passed += word.length + 1;
    return { text: word, start: timeAt(from), end: timeAt(passed), joined: index > 0 };
  });
}

function findCut(words: TimedWord[]): number {
  let best = Math.floor(words.length / 2);
  let bestScore = -Infinity;
  for (let i = MIN_WORDS; i <= words.length - MIN_WORDS; i += 1) {
    const pause = Math.min(words[i].start - words[i - 1].start, 1.5);
    const comma = /[,;:]$/.test(words[i - 1].text) ? 1.2 : 0;
    const joiner = JOINERS.has(words[i].text.toLowerCase()) ? 0.6 : 0;
    const score = pause + comma + joiner - Math.abs(i / words.length - 0.5) * 2;
    if (score > bestScore) [best, bestScore] = [i, score];
  }
  return best;
}

function splitLong(words: TimedWord[]): TimedWord[][] {
  if (words.length <= MAX_WORDS) return [words];
  const cut = findCut(words);
  return [...splitLong(words.slice(0, cut)), ...splitLong(words.slice(cut))];
}

function toLines(words: TimedWord[], endOfVideo: number): VideoLine[] {
  const sentences: TimedWord[][] = [];
  let current: TimedWord[] = [];
  words.forEach((word, at) => {
    current.push(word);
    const next = words[at + 1];
    const ended = SENTENCE_END.test(word.text) && !ABBREVIATION.test(word.text) && current.length >= MIN_WORDS;
    const paused = next && !next.joined && next.start - word.start > PAUSE_SECONDS;
    if (!next || ended || paused) {
      sentences.push(current);
      current = [];
    }
  });
  const groups = sentences.flatMap(splitLong);
  return groups.map((group, at) => {
    const last = group[group.length - 1];
    const spoken = Math.max(last.end, last.start + 0.35 + last.text.length * 0.07);
    const next = groups[at + 1]?.[0].start ?? Math.max(endOfVideo, spoken);
    const start = group[0].start;
    return {
      text: group.map(({ text }) => text).join(' '),
      start: Math.round(start * 100) / 100,
      // Without a real end time, stop soon after the last word instead of playing the silence that follows.
      end: Math.round(Math.max(start + 0.5, Math.min(next, spoken + 0.6)) * 100) / 100,
    };
  });
}

export function cuesToLines(cues: Cue[]): VideoLine[] {
  const words = cues.flatMap(spreadWords);
  return toLines(words, cues[cues.length - 1]?.end ?? 0);
}

interface Json3Event {
  tStartMs?: number;
  dDurationMs?: number;
  /** Rolling captions repeat a line break as an event of its own. */
  aAppend?: number;
  segs?: { utf8?: string; tOffsetMs?: number }[];
}

/** YouTube's own format. Automatic captions carry the time of every word. */
export function parseJson3(data: { events?: Json3Event[] }): VideoLine[] {
  const events = (data.events ?? []).filter((event) => event.segs && !event.aAppend);
  const timed = events.some(({ segs = [] }) => segs.some((seg) => seg.tOffsetMs));
  const cues: Cue[] = events.flatMap(({ tStartMs = 0, dDurationMs = 0, segs = [] }) => {
    const start = tStartMs / 1000;
    const end = start + dDurationMs / 1000;
    if (!timed) return [{ text: segs.map((seg) => seg.utf8 ?? '').join(''), start, end }];
    return segs.map((seg) => {
      const at = start + (seg.tOffsetMs ?? 0) / 1000;
      return { text: seg.utf8 ?? '', start: at, end: at + 0.3 };
    });
  });
  return cuesToLines(cues.filter((cue) => cleanCaption(cue.text)));
}

function parseClock(clock: string): number {
  return clock
    .replace(',', '.')
    .split(':')
    .reduce((total, part) => total * 60 + Number(part), 0);
}

const CUE_TIME = /((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})/;
/** A line of YouTube's transcript panel: "1:05", alone or followed by the text. */
const PANEL_TIME = /^((?:\d+:)?\d{1,2}:\d{2})(?:\s+(.*))?$/;
/** The panel also writes the time in words, such as "1 minute, 5 seconds". */
const SPOKEN_TIME = /^(?:\d+ (?:hours?|minutes?|seconds?)(?:, )?)+/;

/** Reads an .srt or .vtt file, or text copied from YouTube's transcript panel. */
export function parseCaptionText(raw: string): VideoLine[] {
  const rows = raw.replace(/\r/g, '').split('\n').map((row) => row.trim());
  const cues: Cue[] = [];
  if (rows.some((row) => CUE_TIME.test(row))) {
    let cue: Cue | null = null;
    for (const row of rows) {
      const time = row.match(CUE_TIME);
      if (time) {
        cue = { text: '', start: parseClock(time[1]), end: parseClock(time[2]) };
        cues.push(cue);
      } else if (!row) cue = null;
      else if (cue) cue.text += ` ${row}`;
    }
  } else {
    for (const row of rows) {
      const time = row.match(PANEL_TIME);
      if (time) cues.push({ text: time[2] ?? '', start: parseClock(time[1]), end: 0 });
      else if (cues.length) cues[cues.length - 1].text += ` ${row.replace(SPOKEN_TIME, '')}`;
    }
    cues.forEach((cue, at) => {
      cue.end = Math.max(cue.start + 0.5, cues[at + 1]?.start ?? cue.start + 4);
    });
  }
  return cuesToLines(cues.filter((cue) => cleanCaption(cue.text) && cue.end > cue.start));
}

/** Speed while speaking, with the silences left out. */
export function getWordsPerMinute(lines: VideoLine[]): number {
  const seconds = lines.reduce((sum, line) => sum + line.end - line.start, 0);
  const words = lines.reduce((sum, line) => sum + line.text.split(' ').length, 0);
  return seconds ? Math.round((words / seconds) * 60) : 0;
}

export interface VideoPart {
  /** Index of the first line, and of the line after the last. */
  from: number;
  to: number;
}

const PART_SECONDS = 60;

/** Parts of about a minute. Repeating a short part several times beats hearing a long video once. */
export function splitParts(lines: VideoLine[]): VideoPart[] {
  const parts: VideoPart[] = [];
  let from = 0;
  for (let i = 1; i <= lines.length; i += 1) {
    if (i < lines.length && lines[i].end - lines[from].start <= PART_SECONDS) continue;
    parts.push({ from, to: i });
    from = i;
  }
  // A leftover of a few seconds belongs to the part before it.
  const last = parts[parts.length - 1];
  if (parts.length > 1 && lines[last.to - 1].end - lines[last.from].start < 15) {
    parts.splice(-2, 2, { from: parts[parts.length - 2].from, to: last.to });
  }
  return parts;
}

/** The line being said, or the one said last. -1 before the first line. */
export function findLineAt(lines: VideoLine[], time: number): number {
  let low = 0;
  let high = lines.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (lines[middle].start <= time + 0.05) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}
