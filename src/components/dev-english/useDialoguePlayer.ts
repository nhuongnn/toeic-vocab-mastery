import { useCallback, useEffect, useRef, useState } from 'react';
import type { DialogueSpeaker, ListeningDialogue } from '@/types/dev-english';
import type { ClipPlayerStatus, LinePlayer, PlayOptions } from './useClipPlayer';

/** About the gap people leave when they take turns. */
const NATURAL_PAUSE_MS = 400;

/** Sound of each line, kept for the visit so replaying a line never waits for the network. */
const loaded = new Map<string, Promise<string>>();

function loadLine(text: string, accent: DialogueSpeaker['accent']): Promise<string> {
  const key = `${accent}:${text}`;
  const existing = loaded.get(key);
  if (existing) return existing;
  const request = fetch(`/api/tts?text=${encodeURIComponent(text)}&accent=${accent}`, { signal: AbortSignal.timeout(15_000) })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return URL.createObjectURL(await res.blob());
    })
    .catch((err: unknown) => {
      loaded.delete(key);
      throw err;
    });
  loaded.set(key, request);
  return request;
}

function playToEnd(audio: HTMLAudioElement, src: string, rate: number): Promise<void> {
  return new Promise((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error('audio could not be played'));
    audio.src = src;
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    audio.play().catch(reject);
  });
}

/** The browser's own voice, used when the voice service cannot be reached. */
function readInBrowser(text: string, accent: string, rate: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window) || window.speechSynthesis.getVoices().length === 0) {
      reject(new Error('no voice available'));
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent;
    utterance.rate = rate;
    utterance.onend = () => resolve();
    utterance.onerror = () => reject(new Error('browser voice failed'));
    window.speechSynthesis.speak(utterance);
  });
}

/** Reads a conversation line by line, each speaker with their own voice. */
export function useDialoguePlayer({ lines, speakers }: Pick<ListeningDialogue, 'speakers'> & { lines: { speaker: 0 | 1; text: string }[] }): LinePlayer {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Identifies the latest play call; anything older must stop acting. */
  const turnRef = useRef<symbol | null>(null);
  const [status, setStatus] = useState<ClipPlayerStatus>('idle');
  const [activeLine, setActiveLine] = useState<number | null>(null);

  const stop = useCallback(() => {
    turnRef.current = null;
    audioRef.current?.pause();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setActiveLine(null);
    setStatus((current) => (current === 'error' ? current : 'idle'));
  }, []);

  const play = useCallback(
    async (indexes: number[], { rate = 1, loop = false, pauseMs = NATURAL_PAUSE_MS }: PlayOptions) => {
      stop();
      const turn = Symbol('play');
      turnRef.current = turn;
      // One element for every line: Safari only lets an element the learner has started go on by itself.
      const audio = audioRef.current ?? new Audio();
      audioRef.current = audio;
      setStatus('loading');
      try {
        do {
          for (const index of indexes) {
            const { speaker, text } = lines[index];
            const { accent } = speakers[speaker];
            const src = await loadLine(text, accent).catch(() => null);
            if (turnRef.current !== turn) return;
            setStatus('playing');
            setActiveLine(index);
            await (src === null ? readInBrowser(text, accent, rate) : playToEnd(audio, src, rate));
            if (turnRef.current !== turn) return;
            await new Promise((resolve) => setTimeout(resolve, pauseMs));
            if (turnRef.current !== turn) return;
          }
        } while (loop);
        stop();
      } catch (err) {
        if (turnRef.current !== turn) return;
        stop();
        // Safari may refuse sound that starts after a download. The line is ready now, so the next tap works.
        if (err instanceof DOMException && err.name === 'NotAllowedError') return;
        console.warn('[Dev English] Không đọc được hội thoại:', err);
        setStatus('error');
      }
    },
    [lines, speakers, stop]
  );

  useEffect(() => {
    for (const { speaker, text } of lines) loadLine(text, speakers[speaker].accent).catch(() => undefined);
    // Pages stay mounted but hidden after navigation, so the sound has to be stopped here.
    return stop;
  }, [lines, speakers, stop]);

  return {
    status,
    activeLine,
    stop,
    playAll: (options = {}) => void play(lines.map((_, index) => index), options),
    playLine: (index, options = {}) => void play([index], options),
  };
}
