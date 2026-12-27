import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VideoLine } from '@/types/dev-english';
import { findLineAt } from '@/lib/dev-english/video/transcript';
import { createFileEngine, createYouTubeEngine, type Engine, type EngineProblem } from './engines';

interface Range {
  start: number;
  end: number;
  loop: boolean;
  onEnd?: () => void;
  /** The player still reports the old time for a moment after a jump. */
  reached: boolean;
  ended: boolean;
}

export interface RangeOptions {
  loop?: boolean;
  onEnd?: () => void;
}

export interface VideoPlayer {
  ready: boolean;
  playing: boolean;
  problem: EngineProblem | null;
  rate: number;
  setRate: (rate: number) => void;
  /** Where the learner is. Stays inside the sentence that was just played, instead of slipping to the next. */
  getPosition: () => number;
  /** A sentence was played to its end, and nothing after it. */
  isRangeOver: () => boolean;
  /** Plays on from here without stopping. */
  play: () => void;
  pause: () => void;
  playFrom: (seconds: number) => void;
  playRange: (start: number, end: number, options?: RangeOptions) => void;
}

const TICK_MS = 50;
/** Further away than this, the learner has moved the video by hand. */
const SLACK_SECONDS = 1.5;

/** Plays a video inside the element that hostRef is given to. A saved file is used when there is one. */
export function useVideoPlayer(videoId: string, fileUrl: string | null, startAt: number) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const rangeRef = useRef<Range | null>(null);
  const positionRef = useRef(startAt);
  const rateRef = useRef(1);
  /** What was playing when the source changed: a finished download must not stop the learner. */
  const lastRef = useRef<{ fileUrl: string | null; playing: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState<EngineProblem | null>(null);
  const [rate, setRateState] = useState(1);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const resume = lastRef.current?.playing === true && lastRef.current.fileUrl !== fileUrl;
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
      onProblem: setProblem,
    };
    const engine = fileUrl
      ? createFileEngine(host, fileUrl, positionRef.current, events)
      : createYouTubeEngine(host, videoId, positionRef.current, events);
    engineRef.current = engine;

    const timer = setInterval(() => {
      const time = engine.getTime();
      const range = rangeRef.current;
      if (range && !range.ended) {
        const inside = time >= range.start - SLACK_SECONDS && time < range.end;
        if (!range.reached) range.reached = inside;
        else if (time < range.start - SLACK_SECONDS || time > range.end + SLACK_SECONDS) rangeRef.current = null;
        else if (time >= range.end) {
          if (range.loop) {
            range.reached = false;
            engine.seek(range.start);
          } else {
            range.ended = true;
            engine.pause();
            range.onEnd?.();
          }
        }
      }
      positionRef.current = time;
    }, TICK_MS);

    // Pages stay mounted but hidden after navigation, so the sound has to be stopped here.
    return () => {
      clearInterval(timer);
      lastRef.current = { fileUrl, playing: isPlaying };
      engineRef.current = null;
      rangeRef.current = null;
      engine.destroy();
      setReady(false);
      setPlaying(false);
      setProblem(null);
    };
  }, [videoId, fileUrl]);

  const setRate = useCallback((next: number) => {
    rateRef.current = next;
    setRateState(next);
    engineRef.current?.setRate(next);
  }, []);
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
  const playRange = useCallback((start: number, end: number, { loop = false, onEnd }: RangeOptions = {}) => {
    rangeRef.current = { start, end, loop, onEnd, reached: false, ended: false };
    engineRef.current?.seek(start);
    engineRef.current?.play();
  }, []);

  const player = useMemo<VideoPlayer>(
    () => ({ ready, playing, problem, rate, setRate, getPosition, isRangeOver, play, pause, playFrom, playRange }),
    [ready, playing, problem, rate, setRate, getPosition, isRangeOver, play, pause, playFrom, playRange]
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
