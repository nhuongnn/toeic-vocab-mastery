import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListeningClip } from '@/types/dev-english';
import { loadClip } from '@/lib/dev-english/clip-audio';

export type ClipPlayerStatus = 'idle' | 'loading' | 'playing' | 'error';

interface PlayOptions {
  rate?: number;
  loop?: boolean;
}

function seek(audio: HTMLAudioElement, seconds: number) {
  const move = () => {
    audio.currentTime = seconds;
  };
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) move();
  else audio.addEventListener('loadedmetadata', move, { once: true });
}

function setRate(audio: HTMLAudioElement, rate: number) {
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
}

/** Plays parts of a listening clip. Times are in seconds from the start of the episode. */
export function useClipPlayer(clip: ListeningClip) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Identifies the latest play() call; anything older must stop acting. */
  const turnRef = useRef<symbol | null>(null);
  const frameRef = useRef(0);
  const [status, setStatus] = useState<ClipPlayerStatus>('idle');
  const [time, setTime] = useState(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    turnRef.current = null;
    audioRef.current?.pause();
    setStatus((current) => (current === 'error' ? current : 'idle'));
  }, []);

  const play = useCallback(
    async (start: number, end: number, { rate = 1, loop = false }: PlayOptions = {}) => {
      const turn = Symbol('play');
      turnRef.current = turn;
      cancelAnimationFrame(frameRef.current);
      audioRef.current?.pause();
      setStatus('loading');
      try {
        const { src, offset } = await loadClip(clip);
        if (turnRef.current !== turn) return;
        const audio = audioRef.current ?? new Audio(src);
        audioRef.current = audio;
        setRate(audio, rate);
        seek(audio, start - offset);
        await audio.play();
        if (turnRef.current !== turn) return;
        setStatus('playing');

        // timeupdate fires only about four times a second, too coarse to stop between two sentences.
        const tick = () => {
          if (turnRef.current !== turn) return;
          const now = audio.currentTime + offset;
          if (!audio.seeking && (now >= end || audio.ended)) {
            if (!loop) {
              stop();
              return;
            }
            seek(audio, start - offset);
          } else if (!audio.seeking) {
            setTime(now);
          }
          frameRef.current = requestAnimationFrame(tick);
        };
        frameRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (turnRef.current !== turn) return;
        turnRef.current = null;
        // Safari may refuse sound that starts after a download. The clip is ready now, so the next tap works.
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          setStatus('idle');
          return;
        }
        console.warn('[Dev English] Không phát được đoạn nghe:', err);
        setStatus('error');
      }
    },
    [clip, stop]
  );

  useEffect(() => {
    // Download ahead so the first tap plays at once. A failure is reported when the learner presses play.
    loadClip(clip).catch(() => undefined);
    // Pages stay mounted but hidden after navigation, so the sound has to be stopped here.
    return stop;
  }, [clip, stop]);

  return { play, stop, status, time };
}
