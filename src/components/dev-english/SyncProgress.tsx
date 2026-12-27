'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { subscribeDevEnglish } from '@/hooks/useDevEnglishProgress';
import { syncProgress } from '@/lib/dev-english/sync';
import { createRemote, localProgress, switchAccount } from '@/lib/dev-english/sync-client';
import { supabase } from '@/lib/supabase';

/** Watching a video saves every few seconds. Sending all of that would be a waste. */
const SEND_EVERY_MS = 20_000;
const FIRST_SEND_MS = 3000;
const RETRY_MS = 60_000;

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'synced' | 'error';
  at: number | null;
}

const INITIAL: SyncStatus = { state: 'idle', at: null };
let status = INITIAL;
const listeners = new Set<() => void>();

function setStatus(next: Partial<SyncStatus>) {
  status = { ...status, ...next };
  listeners.forEach((listener) => listener());
}

function subscribeStatus(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribeStatus, () => status, () => INITIAL);
}

/** One tab at a time, so two tabs do not race for the same row. */
async function runAlone(work: () => Promise<void>): Promise<void> {
  if (navigator.locks) await navigator.locks.request('dev-english-sync', work);
  else await work();
}

/** Keeps Dev English progress the same in this browser and in the learner's account. Shows nothing. */
export function SyncProgress() {
  const userId = useAuth().user?.id;

  useEffect(() => {
    if (!userId || !supabase) return;
    const remote = createRemote(supabase, userId);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let changed = false;
    let stopped = false;
    let lastRun = 0;

    const schedule = (delay: number) => {
      if (timer || stopped) return;
      timer = setTimeout(() => void run(), delay);
    };
    const run = async () => {
      clearTimeout(timer);
      timer = undefined;
      if (running) return;
      running = true;
      changed = false;
      setStatus({ state: 'syncing' });
      try {
        await runAlone(async () => {
          switchAccount(userId);
          await syncProgress(userId, localProgress, remote);
        });
        setStatus({ state: 'synced', at: Date.now() });
      } catch (err) {
        console.warn('[Dev English] Cannot sync progress:', err instanceof Error ? err.message : err);
        setStatus({ state: 'error' });
        changed = true;
        schedule(RETRY_MS);
      }
      running = false;
      lastRun = Date.now();
      if (changed) schedule(SEND_EVERY_MS);
    };

    const unsubscribe = subscribeDevEnglish(() => {
      changed = true;
      if (!running) schedule(Math.max(FIRST_SEND_MS, lastRun + SEND_EVERY_MS - Date.now()));
    });
    const handleVisibility = () => {
      // Leaving: send what is left. Coming back: another device may have gone on.
      if (document.visibilityState === 'hidden' ? changed : Date.now() - lastRun > SEND_EVERY_MS) void run();
    };
    const handleOnline = () => void run();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    void run();

    return () => {
      if (changed) void run();
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      setStatus(INITIAL);
    };
  }, [userId]);

  return null;
}
