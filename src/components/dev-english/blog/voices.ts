import { BYTES_PER_SECOND, createSlicer, toWav } from '@/lib/dev-english/blog/sound';
import { cut, type SpokenLanguage, type SpokenPart, type VoiceOption } from '@/lib/dev-english/blog/speech';
import { findVoice, keepVoice } from '@/lib/dev-english/blog/voice-cache';

/** The three voices that can read a part, from the most natural one to the one that is always there. */

export interface Sound {
  /** A file to play, or a sentence for the voice of the browser. */
  play: Blob | string;
  /** The first letter of the part it says, and the one after the last. An estimate for the AI voice. */
  from: () => number;
  to: () => number;
}

export interface Feed {
  /** The sound at this place, as soon as there is one. Null after the last one. */
  get: (index: number) => Promise<Sound | null>;
}

/** The free service takes 200 letters. */
const GOOGLE_LETTERS = 180;
const BROWSER_LETTERS = 300;
const LETTERS_PER_SECOND: Record<SpokenLanguage, number> = { en: 15, vi: 14 };
const GOOGLE_TIMEOUT_MS = 15_000;

export type GetVoice = (part: SpokenPart, voice: VoiceOption) => Promise<ReadableStream<Uint8Array>>;

/** Goes on to the end once started, also when nobody listens any more: the request is spent, so its sound is kept. */
export function openAiFeed(part: SpokenPart, voice: VoiceOption, getVoice: GetVoice): Feed {
  const sounds: Sound[] = [];
  let state: 'making' | 'done' | 'failed' = 'making';
  let failure: unknown;
  let wake: (() => void)[] = [];
  const letters = part.text.length;
  let cutSeconds = 0;
  let total = letters / LETTERS_PER_SECOND[part.lang];
  const notify = () => {
    wake.forEach((go) => go());
    wake = [];
  };
  const add = (samples: Uint8Array<ArrayBuffer>) => {
    const begin = cutSeconds;
    cutSeconds += samples.length / BYTES_PER_SECOND;
    const end = cutSeconds;
    const letterAt = (second: number) => (second / Math.max(total, cutSeconds)) * letters;
    sounds.push({ play: toWav(samples), from: () => letterAt(begin), to: () => letterAt(end) });
    notify();
  };

  void (async () => {
    try {
      const slicer = createSlicer();
      const kept = await findVoice(part, voice);
      if (kept) {
        total = kept.length / BYTES_PER_SECOND;
        slicer.push(kept).forEach(add);
      } else {
        const reader = (await getVoice(part, voice)).getReader();
        const all: Uint8Array<ArrayBuffer>[] = [];
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          all.push(new Uint8Array(chunk.value));
          slicer.push(chunk.value).forEach(add);
        }
        void keepVoice(part, voice, new Blob(all));
      }
      slicer.end().forEach(add);
      total = cutSeconds;
      state = 'done';
    } catch (err) {
      failure = err;
      state = 'failed';
    }
    notify();
  })();

  return {
    async get(index) {
      while (index >= sounds.length && state === 'making') await new Promise<void>((resolve) => wake.push(resolve));
      if (index < sounds.length) return sounds[index];
      if (state === 'failed') throw failure;
      return null;
    },
  };
}

function toPlaces({ text, lang }: SpokenPart, most: number) {
  let place = 0;
  // Never across blocks, so that the block being read is exact.
  return text
    .split(/(?<=\n\n)/)
    .flatMap((block) => cut(block, lang, most))
    .map((piece) => {
      const from = text.indexOf(piece, place);
      place = from + piece.length;
      return { piece: piece.trim(), from: () => from, to: () => from + piece.length };
    });
}

/** The voice of Google Translate, which the app also uses for words. It knows accents of English only, and no gender. No daily limit is known. */
export function openGoogleFeed(part: SpokenPart, { code }: VoiceOption): Feed {
  const places = toPlaces(part, GOOGLE_LETTERS);
  const loaded = new Map<number, Promise<Blob>>();
  const load = (index: number) => {
    let request = loaded.get(index);
    if (!request) {
      const query = new URLSearchParams({ text: places[index].piece, accent: code });
      request = fetch(`/api/tts?${query}`, { signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) }).then((res) => {
        if (!res.ok) throw new Error('Giọng Google đang bận.');
        return res.blob();
      });
      request.catch(() => loaded.delete(index));
      loaded.set(index, request);
    }
    return request;
  };
  return {
    async get(index) {
      if (index >= places.length) return null;
      const request = load(index);
      if (index + 1 < places.length) load(index + 1).catch(() => undefined);
      return { play: await request, from: places[index].from, to: places[index].to };
    },
  };
}

export function openBrowserFeed(part: SpokenPart): Feed {
  const places = toPlaces(part, BROWSER_LETTERS);
  return { get: async (index) => (index < places.length ? { play: places[index].piece, from: places[index].from, to: places[index].to } : null) };
}

export function sayInBrowser(text: string, lang: SpokenLanguage, { code }: VoiceOption, rate: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const voices = 'speechSynthesis' in window ? window.speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(lang)) : [];
    const score = ({ lang: own, name }: SpeechSynthesisVoice) =>
      (own.replace('_', '-').toLowerCase() === code.toLowerCase() ? 2 : 0) + (/natural|neural|google|premium|enhanced/i.test(name) ? 1 : 0);
    const voice = voices.sort((a, b) => score(b) - score(a)).at(0);
    if (!voice) {
      reject(new Error(`Chưa đọc được: trình duyệt này cũng không có giọng ${lang === 'vi' ? 'tiếng Việt' : 'tiếng Anh'}.`));
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    utterance.onend = () => resolve();
    utterance.onerror = () => reject(new Error('Giọng của trình duyệt bị lỗi.'));
    window.speechSynthesis.speak(utterance);
  });
}
