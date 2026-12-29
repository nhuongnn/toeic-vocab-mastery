import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VideoLine } from '@/types/dev-english';
import { findLineAt } from '@/lib/dev-english/video/transcript';
import { createFileEngine, createYouTubeEngine, type Engine, type EngineProblem, type FileSource, type MediaInfo } from './engines';

interface Range {
  /** What was asked for. The position reported stays inside it. */
  start: number;
  end: number;
  /** Where the sound starts and stops: the sentence with some extra time around it. */
  from: number;
  to: number;
  loop: boolean;
  onEnd?: () => void;
  /** The player still reports the old time for a moment after a jump. */
  reached: boolean;
  ended: boolean;
}

export interface RangeOptions {
  loop?: boolean;
  /** Stop before the next sentence is heard, even if the last word may be cut short. */
  tight?: boolean;
  onEnd?: () => void;
}

export interface VideoPlayer {
  ready: boolean;
  playing: boolean;
  problem: EngineProblem | null;
  rate: number;
  setRate: (rate: number) => void;
  /** Start again from the beginning each time the video ends. */
  repeat: boolean;
  setRepeat: (repeat: boolean) => void;
  /** Length of the video in seconds, 0 while unknown. */
  getDuration: () => number;
  /** Where the learner is. Stays inside the sentence that was just played, instead of slipping to the next. */
  getPosition: () => number;
  /** A sentence was played to its end, and nothing after it. */
  isRangeOver: () => boolean;
  /** Plays on from here without stopping. */
  play: () => void;
  pause: () => void;
  playFrom: (seconds: number) => void;
  playRange: (start: number, end: number, options?: RangeOptions) => void;
  /** Lets the sentence being played go on to its end, then stops. Stops now if it is already over. */
  stopAfter: (start: number, end: number) => void;
}

const TICK_MS = 50;
/** Further away than this, the learner has moved the video by hand. */
const SLACK_SECONDS = 1.5;
/** Captions often end a sentence just as the next one is heard, so a tight stop comes earlier, in the silence between. */
const TIGHT_SECONDS = 0.2;

/**
 * Plays a video inside the element that hostRef is given to. A file is used when there is one.
 * `pad` widens every sentence, for captions whose times are not exact.
 */
export function useVideoPlayer(videoId: string, source: FileSource | null, startAt: number, info: MediaInfo, pad = 0) {
  const url = source?.url ?? null;
  const soundOnly = source?.soundOnly ?? false;
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const rangeRef = useRef<Range | null>(null);
  const positionRef = useRef(startAt);
  const rateRef = useRef(1);
  const repeatRef = useRef(false);
  /** What was playing when the source changed: a finished download must not stop the learner. */
  const lastRef = useRef<{ source: string; playing: boolean } | null>(null);
  const infoRef = useRef(info);
  useEffect(() => {
    infoRef.current = info;
  });
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState<EngineProblem | null>(null);
  const [rate, setRateState] = useState(1);
  const [repeat, setRepeatState] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Not when the page is only shown again: then the sound would start by itself.
    const sourceKey = `${soundOnly} ${url}`;
    const resume = lastRef.current?.playing === true && lastRef.current.source !== sourceKey;
    let isPlaying = false;
    const events = {
      onReady: () => {
        setProblem(null);
        setReady(true);
        engineRef.current?.setRate(rateRef.current);
        if (resume) engineRef.current?.play();
      },
      onPlaying: (now: boolean) => {
        isPlaying = now;
        setPlaying(now);
        // Pressing play on the video itself after a sentence has ended means: go on.
        if (now && rangeRef.current?.ended) rangeRef.current = null;
      },
      onEnded: () => {
        const range = rangeRef.current;
        // The last sentence may be timed to end after the video does.
        if (range && !range.ended) {
          finishRange(range);
          if (range.loop) engine.play();
        } else if (repeatRef.current) {
          rangeRef.current = null;
          engine.seek(0);
          engine.play();
        }
      },
      onProblem: setProblem,
      onTime: () => follow(),
    };
    const engine = url
      ? createFileEngine(host, { url, soundOnly }, positionRef.current, () => infoRef.current, events)
      : createYouTubeEngine(host, videoId, positionRef.current, events);
    engineRef.current = engine;

    function finishRange(range: Range) {
      if (range.loop) {
        range.reached = false;
        engine.seek(range.from);
      } else {
        range.ended = true;
        engine.pause();
        range.onEnd?.();
      }
    }

    function follow() {
      const time = engine.getTime();
      const range = rangeRef.current;
      if (range && !range.ended) {
        const { from, to } = range;
        const inside = time >= from - SLACK_SECONDS && time < to;
        if (!range.reached) range.reached = inside;
        else if (time < from - SLACK_SECONDS || time > to + SLACK_SECONDS) rangeRef.current = null;
        else if (time >= to) finishRange(range);
      }
      positionRef.current = time;
    }
    const timer = setInterval(follow, TICK_MS);

    // Pages stay mounted but hidden after navigation, so the sound has to be stopped here.
    return () => {
      clearInterval(timer);
      lastRef.current = { source: sourceKey, playing: isPlaying };
      engineRef.current = null;
      rangeRef.current = null;
      engine.destroy();
      setReady(false);
      setPlaying(false);
      setProblem(null);
    };
  }, [videoId, url, soundOnly]);

  const setRate = useCallback((next: number) => {
    rateRef.current = next;
    setRateState(next);
    engineRef.current?.setRate(next);
  }, []);
  const setRepeat = useCallback((next: boolean) => {
    repeatRef.current = next;
    setRepeatState(next);
  }, []);
  const getDuration = useCallback(() => engineRef.current?.getDuration() ?? 0, []);
  const getPosition = useCallback(() => {
    const range = rangeRef.current;
    if (!range) return positionRef.current;
    return Math.min(Math.max(positionRef.current, range.start), range.end - 0.1);
  }, []);
  const isRangeOver = useCallback(() => rangeRef.current?.ended === true, []);
  const play = useCallback(() => {
    rangeRef.current = null;
    engineRef.current?.play();
  }, []);
  const pause = useCallback(() => engineRef.current?.pause(), []);
  const playFrom = useCallback((seconds: number) => {
    rangeRef.current = null;
    engineRef.current?.seek(seconds);
    engineRef.current?.play();
  }, []);
  const playRange = useCallback((start: number, end: number, { loop = false, tight = false, onEnd }: RangeOptions = {}) => {
    const from = Math.max(0, start - pad);
    const to = tight ? end - TIGHT_SECONDS : end + pad;
    rangeRef.current = { start, end, from, to, loop, onEnd, reached: false, ended: false };
    engineRef.current?.seek(from);
    engineRef.current?.play();
  }, [pad]);
  const stopAfter = useCallback((start: number, end: number) => {
    const time = engineRef.current?.getTime() ?? positionRef.current;
    const from = Math.max(0, start - pad);
    const to = end - TIGHT_SECONDS;
    const ended = time >= to;
    const reached = !ended && time >= from - SLACK_SECONDS;
    rangeRef.current = { start, end, from, to, loop: false, reached, ended };
    if (ended) engineRef.current?.pause();
  }, [pad]);

  const player = useMemo<VideoPlayer>(
    () => ({ ready, playing, problem, rate, setRate, repeat, setRepeat, getDuration, getPosition, isRangeOver, play, pause, playFrom, playRange, stopAfter }),
    [ready, playing, problem, rate, setRate, repeat, setRepeat, getDuration, getPosition, isRangeOver, play, pause, playFrom, playRange, stopAfter]
  );
  return { hostRef, player };
}

/** Index of the sentence being heard. Renders again only when it changes. */
export function useActiveLine({ getPosition }: Pick<VideoPlayer, 'getPosition'>, lines: VideoLine[]): number {
  const [active, setActive] = useState(() => findLineAt(lines, getPosition()));
  useEffect(() => {
    const timer = setInterval(() => setActive(findLineAt(lines, getPosition())), 100);
    return () => clearInterval(timer);
  }, [getPosition, lines]);
  return active;
}
