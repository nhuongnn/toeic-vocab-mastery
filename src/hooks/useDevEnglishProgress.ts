import { useSyncExternalStore } from 'react';
import type { DevEnglishProgress } from '@/types/dev-english';
import { DEV_ENGLISH_STORAGE_KEY, createEmptyProgress, parseProgress } from '@/lib/dev-english/progress';

/**
 * Dev English keeps its own progress. Sharing the TOEIC cards would change the estimated TOEIC score.
 */
const EMPTY = createEmptyProgress();
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cached: DevEnglishProgress = EMPTY;
/** Storage is full or blocked: keep working from memory instead of re-reading an old copy. */
let memoryOnly = false;

function readStorage(): string | null {
  try {
    return localStorage.getItem(DEV_ENGLISH_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getDevEnglishProgress(): DevEnglishProgress {
  if (cachedRaw === undefined) {
    cachedRaw = readStorage();
    cached = parseProgress(cachedRaw);
  }
  return cached;
}

function handleStorage(event: StorageEvent) {
  if (event.key !== DEV_ENGLISH_STORAGE_KEY && event.key !== null) return;
  cachedRaw = undefined;
  listeners.forEach((listener) => listener());
}

export function subscribeDevEnglish(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', handleStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', handleStorage);
  };
}

export type UpdateDevEnglish = (change: (progress: DevEnglishProgress) => DevEnglishProgress) => void;

export const updateDevEnglish: UpdateDevEnglish = (change) => {
  // Another tab may have saved since this one last read, so always start from what is stored.
  const raw = memoryOnly ? cachedRaw : readStorage();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseProgress(raw ?? null);
  }
  cached = change(cached);
  cachedRaw = JSON.stringify(cached);
  try {
    localStorage.setItem(DEV_ENGLISH_STORAGE_KEY, cachedRaw);
    memoryOnly = false;
  } catch (err) {
    memoryOnly = true;
    console.warn('[Dev English] Không lưu được tiến độ:', err);
  }
  listeners.forEach((listener) => listener());
};

export function useDevEnglishProgress(): { progress: DevEnglishProgress; update: UpdateDevEnglish } {
  const progress = useSyncExternalStore(subscribeDevEnglish, getDevEnglishProgress, () => EMPTY);

  return { progress, update: updateDevEnglish };
}
