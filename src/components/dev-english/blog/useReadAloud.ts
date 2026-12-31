import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { blockAt, dropBefore, findBlock, findVoiceOption, listBlocks, type SpokenLanguage, type SpokenPart, type VoiceOption } from '@/lib/dev-english/blog/speech';
import { findVoice } from '@/lib/dev-english/blog/voice-cache';
import { openAiFeed, openBrowserFeed, openGoogleFeed, sayInBrowser, type Feed, type GetVoice } from './voices';

interface State {
  status: 'idle' | 'loading' | 'playing' | 'paused';
  /** The block being read. */
  block: number | null;
  notice: string | null;
}
const IDLE: State = { status: 'idle', block: null, notice: null };

export const RATES = [1, 1.25, 1.5, 1.75, 2, 0.8];
const RATE_KEY = 'dev_english_blog_voice_rate';
const VOICE_KEY = 'dev_english_blog_voice_';
/** Safari only lets an element play by itself later on when the tap itself has started it. */
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

type VoiceName = 'ai' | 'google' | 'browser';
const FALLBACK: Record<VoiceName, { next: VoiceName; label: string } | null> = {
  ai: { next: 'google', label: 'giọng Google, có thể khác giọng đã chọn' },
  google: { next: 'browser', label: 'giọng của trình duyệt' },
  browser: null,
};

/** Where the reading is. */
interface Place {
  /** The parts being read. The first one can be the rest of a part of the article. */
  queue: SpokenPart[];
  part: number;
  letter: number;
  /** The element holds sound of this place, which can go on after a pause. */
  hasSound: boolean;
}

function readRate(): number {
  try {
    const stored = Number(localStorage.getItem(RATE_KEY));
    return RATES.includes(stored) ? stored : 1;
  } catch {
    return 1;
  }
}

function readChoice(lang: SpokenLanguage): VoiceOption {
  try {
    return findVoiceOption(lang, localStorage.getItem(VOICE_KEY + lang));
  } catch {
    return findVoiceOption(lang, null);
  }
}

/** Reads the parts one after the other. `parts` must stay the same array while the text is the same. */
export function useReadAloud(parts: SpokenPart[], title: string, getVoice: GetVoice) {
  const [state, setState] = useState(IDLE);
  const [rate, setRateState] = useState(readRate);
  const rateRef = useRef(rate);
  const [chosen, setChosen] = useState(() => ({ vi: readChoice('vi'), en: readChoice('en') }));
  const chosenRef = useRef(chosen);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const addressRef = useRef('');
  /** Identifies the latest call; anything older must stop acting. */
  const turnRef = useRef<symbol | null>(null);
  const placeRef = useRef<Place>({ queue: [], part: 0, letter: 0, hasSound: false });
  /** After a failure the next voice reads all the rest, so that it does not change back and forth. */
  const voiceRef = useRef<VoiceName>('ai');
  const feedsRef = useRef(new Map<SpokenPart, Partial<Record<VoiceName, Feed>>>());
  const blocks = useMemo(() => listBlocks(parts), [parts]);

  const halt = useCallback(() => {
    turnRef.current = null;
    placeRef.current = { ...placeRef.current, hasSound: false };
    audioRef.current?.pause();
    URL.revokeObjectURL(addressRef.current);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const stop = useCallback(() => {
    halt();
    setState(IDLE);
  }, [halt]);

  const openFeed = (part: SpokenPart): Feed => {
    const feeds = feedsRef.current.get(part) ?? {};
    feedsRef.current.set(part, feeds);
    const voice = voiceRef.current;
    const choice = chosenRef.current[part.lang];
    return (feeds[voice] ??= voice === 'ai' ? openAiFeed(part, choice, getVoice) : voice === 'google' ? openGoogleFeed(part, choice) : openBrowserFeed(part));
  };

  /** Has to be called right in the handler of the tap. */
  const getAudio = () => {
    if (!audioRef.current) {
      audioRef.current = new Audio(SILENCE);
      audioRef.current.play().catch(() => undefined);
    }
    return audioRef.current;
  };

  const run = async (queue: SpokenPart[], from: number, letter: number) => {
    halt();
    const audio = getAudio();
    const turn = Symbol('read');
    turnRef.current = turn;
    const isOld = () => turnRef.current !== turn;
    const update = (change: Partial<State>) => {
      if (isOld()) return;
      setState((current) => (Object.entries(change).every(([key, value]) => current[key as keyof State] === value) ? current : { ...current, ...change }));
    };

    const playFile = (file: Blob, startAt: number, onShare: (share: number) => void) =>
      new Promise<void>((resolve, reject) => {
        URL.revokeObjectURL(addressRef.current);
        addressRef.current = URL.createObjectURL(file);
        audio.onloadedmetadata = () => {
          if (startAt > 0) audio.currentTime = startAt * audio.duration;
        };
        audio.ontimeupdate = () => !isOld() && audio.duration > 0 && onShare(Math.max(startAt, audio.currentTime / audio.duration));
        audio.onplay = () => update({ status: 'playing' });
        // Also when the phone or the headphones pause it.
        audio.onpause = () => !audio.ended && update({ status: 'paused' });
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('Không phát được âm thanh.'));
        audio.src = addressRef.current;
        audio.defaultPlaybackRate = rateRef.current;
        audio.playbackRate = rateRef.current;
        placeRef.current.hasSound = true;
        audio.play().catch((err: unknown) => {
          const name = err instanceof DOMException ? err.name : '';
          // The browser wants one more tap, and the sound is ready for it. An abort is a pause before it began.
          if (name === 'NotAllowedError') update({ status: 'paused' });
          else if (name !== 'AbortError') reject(err);
        });
      });

    const readPart = async (index: number) => {
      const part = queue[index];
      const feed = openFeed(part);
      const { letter: first } = placeRef.current;
      for (let at = 0; ; at++) {
        // Only shown when the wait is long enough to notice.
        const waiting = setTimeout(() => update({ status: 'loading' }), 150);
        const sound = await feed.get(at).finally(() => clearTimeout(waiting));
        if (isOld() || !sound) return;
        if (sound.to() <= first + 1) continue;
        const [begin, end] = [sound.from(), sound.to()];
        const startAt = Math.max(0, (first - begin) / (end - begin));
        const reach = (reached: number) => {
          placeRef.current.letter = reached;
          update({ block: blockAt(part, Math.max(first, reached)) });
        };
        reach(Math.max(first, begin));
        if (typeof sound.play === 'string') {
          update({ status: 'playing' });
          await sayInBrowser(sound.play, part.lang, chosenRef.current[part.lang], rateRef.current);
        } else await playFile(sound.play, startAt, (share) => reach(sound.from() + share * (sound.to() - sound.from())));
        if (isOld()) return;
        placeRef.current = { ...placeRef.current, letter: sound.to(), hasSound: false };
      }
    };

    placeRef.current = { queue, part: from, letter, hasSound: false };
    update({ status: 'loading', block: blockAt(queue[from], letter) });
    try {
      for (let index = from; index < queue.length; ) {
        try {
          await readPart(index);
        } catch (err) {
          if (isOld()) return;
          // Asked anew when the learner starts again. What is still being made stays, and is not paid for twice.
          delete feedsRef.current.get(queue[index])?.[voiceRef.current];
          const fallback = FALLBACK[voiceRef.current];
          if (!fallback) throw err;
          voiceRef.current = fallback.next;
          const reason = err instanceof TypeError || !(err instanceof Error) || err instanceof DOMException ? 'Kết nối bị ngắt.' : err.message;
          update({ notice: `${reason} Đang đọc tiếp bằng ${fallback.label}.` });
          continue;
        }
        if (isOld()) return;
        index++;
        placeRef.current = { queue, part: index, letter: 0, hasSound: false };
      }
      stop();
    } catch (err) {
      if (isOld()) return;
      halt();
      setState({ ...IDLE, notice: err instanceof Error ? err.message : 'Không đọc được bài này.' });
    }
  };

  const goTo = async (block: number) => {
    const { queue, part } = placeRef.current;
    // In the part being read the sound is there, or on its way.
    const near = queue[part] && findBlock([queue[part]], block);
    if (near && queue[part].blocks[0].at <= block && state.status !== 'idle') return run(queue, part, near.letter);
    const found = findBlock(parts, block);
    if (!found) return stop();
    halt();
    getAudio();
    const turn = Symbol('look');
    turnRef.current = turn;
    setState((current) => ({ ...current, status: 'loading', block }));
    const whole = parts[found.part];
    const isReady = found.letter === 0 || voiceRef.current !== 'ai' || feedsRef.current.get(whole)?.ai || (await findVoice(whole, chosenRef.current[whole.lang]));
    if (turnRef.current !== turn) return;
    if (isReady) return run(parts, found.part, found.letter);
    // Making the sound before the place would keep the learner waiting. Later parts stay as they are, and so does their kept sound.
    return run(parts.with(found.part, dropBefore(whole, found.letter)), found.part, 0);
  };

  /** From the block, or from the beginning. */
  const start = (block: number | null) => {
    // Every start gives the AI voice another chance.
    voiceRef.current = 'ai';
    placeRef.current = { queue: [], part: 0, letter: 0, hasSound: false };
    setState(IDLE);
    void goTo(findBlock(parts, block ?? blocks[0]) ? (block ?? blocks[0]) : blocks[0]);
  };

  const pause = () => {
    if (placeRef.current.hasSound) audioRef.current?.pause();
    else {
      halt();
      setState((current) => ({ ...current, status: 'paused' }));
    }
  };

  const resume = () => {
    const { queue, part, letter, hasSound } = placeRef.current;
    if (hasSound) audioRef.current?.play().catch(() => undefined);
    else if (queue[part]) void run(queue, part, letter);
    else if (state.block !== null) void goTo(state.block);
  };

  const position = state.block === null ? 0 : Math.max(0, blocks.indexOf(state.block));
  const previous = () => void goTo(blocks[Math.max(0, position - 1)]);
  const next = () => position < blocks.length - 1 && void goTo(blocks[position + 1]);

  /** Goes on from the block being read, in the new voice. */
  const setVoice = (lang: SpokenLanguage, id: string) => {
    const voice = findVoiceOption(lang, id);
    chosenRef.current = { ...chosenRef.current, [lang]: voice };
    setChosen(chosenRef.current);
    try {
      localStorage.setItem(VOICE_KEY + lang, voice.id);
    } catch {
      // Still used until the page is closed.
    }
    const { status, block } = state;
    halt();
    feedsRef.current.clear();
    voiceRef.current = 'ai';
    // Without a queue, going on starts from the parts of the article again.
    placeRef.current = { queue: [], part: 0, letter: 0, hasSound: false };
    setState((current) => ({ ...current, notice: null }));
    if (block !== null && (status === 'playing' || status === 'loading')) void goTo(block);
  };

  const setRate = (value: number) => {
    rateRef.current = value;
    setRateState(value);
    if (audioRef.current) audioRef.current.playbackRate = value;
    try {
      localStorage.setItem(RATE_KEY, String(value));
    } catch {
      // Still used until the page is closed.
    }
  };

  // Pages stay mounted but hidden after navigation, so the sound has to be stopped here. Also for another text.
  useEffect(() => {
    // The first call only makes the browser load its voices.
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
    const feeds = feedsRef.current;
    return () => {
      stop();
      feeds.clear();
    };
  }, [parts, stop]);

  // Buttons on the lock screen and on headphones.
  const isOn = state.status !== 'idle';
  const actions = useRef({ pause, resume, previous, next });
  useEffect(() => {
    actions.current = { pause, resume, previous, next };
  });
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!isOn || !session || typeof MediaMetadata === 'undefined') return;
    const handlers: [MediaSessionAction, () => void][] = [
      ['play', () => actions.current.resume()],
      ['pause', () => actions.current.pause()],
      ['previoustrack', () => actions.current.previous()],
      ['nexttrack', () => actions.current.next()],
    ];
    session.metadata = new MediaMetadata({ title });
    handlers.forEach(([action, handler]) => session.setActionHandler(action, handler));
    return () => {
      session.metadata = null;
      handlers.forEach(([action]) => session.setActionHandler(action, null));
    };
  }, [isOn, title]);

  return { ...state, position, count: blocks.length, rate, setRate, chosen, setVoice, start, stop, pause, resume, previous, next };
}

export type ReadAloud = ReturnType<typeof useReadAloud>;
