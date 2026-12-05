'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  FOCUS_TIMER_STORAGE_KEY,
  FocusTimerSnapshot,
  FocusTimerState,
  TIMES_UP_OVERLAY_DURATION_MS,
  clearAllFocusHistory,
  completeFocusTimer,
  createDefaultFocusTimerState,
  getLiveFocusTimerSnapshot,
  getTodayFocusSeconds,
  loadFocusTimerState,
  pauseFocusTimer,
  playFocusCompletionChime,
  resetFocusTimer,
  sanitizeFocusTimerState,
  saveFocusTimerState,
  setFocusTimerDuration,
  setFocusTimerEnabled,
  startFocusTimer,
} from '@/lib/focus-timer';

interface FocusTimerContextValue {
  state: FocusTimerState;
  snapshot: FocusTimerSnapshot;
  todayFocusSeconds: number;
  isLoaded: boolean;
  justCompleted: boolean;
  showTimesUpOverlay: boolean;
  dismissCompleted: () => void;
  dismissTimesUpOverlay: () => void;
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  toggleSound: () => void;
  start: () => void;
  pause: () => void;
  togglePlayPause: () => void;
  reset: () => void;
  setDurationMinutes: (minutes: number) => void;
  clearAll: () => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | undefined>(undefined);

export function FocusTimerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FocusTimerState>(() => createDefaultFocusTimerState(0));
  const [nowMs, setNowMs] = useState<number>(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);
  const [showTimesUpOverlay, setShowTimesUpOverlay] = useState(false);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Hydrate from localStorage on client mount
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const currentNow = Date.now();
      const loaded = loadFocusTimerState(currentNow);
      setState(loaded);
      setNowMs(currentNow);
      saveFocusTimerState(loaded);
      setIsLoaded(true);
    });

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== FOCUS_TIMER_STORAGE_KEY) return;
      try {
        const parsed = e.newValue ? JSON.parse(e.newValue) : null;
        const nextNow = Date.now();
        setState(sanitizeFocusTimerState(parsed, nextNow));
        setNowMs(nextNow);
      } catch {}
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const commitState = useCallback((updater: (prev: FocusTimerState, ts: number) => FocusTimerState) => {
    const ts = Date.now();
    setNowMs(ts);
    setState((prev) => {
      const next = updater(prev, ts);
      saveFocusTimerState(next);
      return next;
    });
  }, []);

  // Live ticker while running
  useEffect(() => {
    if (!isLoaded || state.status !== 'running') return;

    const tick = () => {
      const ts = Date.now();
      setNowMs(ts);
      const current = stateRef.current;
      if (current.status !== 'running') return;
      const snap = getLiveFocusTimerSnapshot(current, ts);
      if (snap.isCompletedNow) {
        const completed = completeFocusTimer(current, ts);
        saveFocusTimerState(completed);
        setState(completed);
        setJustCompleted(true);
        setShowTimesUpOverlay(true);
        if (completed.soundEnabled) {
          playFocusCompletionChime();
        }
      }
    };

    tick();
    const intervalId = setInterval(tick, 500);
    return () => clearInterval(intervalId);
  }, [isLoaded, state.status]);

  // Auto-hide completion notice after 8s
  useEffect(() => {
    if (!justCompleted) return;
    const timer = setTimeout(() => setJustCompleted(false), 8000);
    return () => clearTimeout(timer);
  }, [justCompleted]);

  // Auto-hide center-screen Time's up overlay within 5 seconds
  useEffect(() => {
    if (!showTimesUpOverlay) return;
    const timer = setTimeout(
      () => setShowTimesUpOverlay(false),
      TIMES_UP_OVERLAY_DURATION_MS
    );
    return () => clearTimeout(timer);
  }, [showTimesUpOverlay]);

  const setEnabled = useCallback(
    (enabled: boolean) => {
      if (!enabled) {
        setJustCompleted(false);
        setShowTimesUpOverlay(false);
      }
      commitState((prev, ts) => setFocusTimerEnabled(prev, enabled, ts));
    },
    [commitState]
  );

  const toggleEnabled = useCallback(() => {
    setJustCompleted(false);
    setShowTimesUpOverlay(false);
    commitState((prev, ts) => setFocusTimerEnabled(prev, !prev.enabled, ts));
  }, [commitState]);

  const toggleSound = useCallback(() => {
    commitState((prev, ts) => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
      updatedAt: new Date(ts).toISOString(),
    }));
  }, [commitState]);

  const start = useCallback(() => {
    setJustCompleted(false);
    setShowTimesUpOverlay(false);
    commitState((prev, ts) => startFocusTimer(prev, ts));
  }, [commitState]);

  const pause = useCallback(() => {
    commitState((prev, ts) => pauseFocusTimer(prev, ts));
  }, [commitState]);

  const togglePlayPause = useCallback(() => {
    setJustCompleted(false);
    setShowTimesUpOverlay(false);
    commitState((prev, ts) =>
      prev.status === 'running' ? pauseFocusTimer(prev, ts) : startFocusTimer(prev, ts)
    );
  }, [commitState]);

  const reset = useCallback(() => {
    setJustCompleted(false);
    setShowTimesUpOverlay(false);
    commitState((prev, ts) => resetFocusTimer(prev, ts));
  }, [commitState]);

  const setDurationMinutes = useCallback(
    (minutes: number) => {
      setJustCompleted(false);
      setShowTimesUpOverlay(false);
      commitState((prev, ts) => setFocusTimerDuration(prev, minutes, ts));
    },
    [commitState]
  );

  const clearAll = useCallback(() => {
    setJustCompleted(false);
    setShowTimesUpOverlay(false);
    commitState((prev, ts) => clearAllFocusHistory(prev, ts));
  }, [commitState]);

  const dismissCompleted = useCallback(() => {
    setJustCompleted(false);
  }, []);

  const dismissTimesUpOverlay = useCallback(() => {
    setShowTimesUpOverlay(false);
  }, []);

  const snapshot = useMemo(() => {
    if (!isLoaded) {
      return getLiveFocusTimerSnapshot(state, 0);
    }
    return getLiveFocusTimerSnapshot(state, nowMs);
  }, [isLoaded, state, nowMs]);

  const todayFocusSeconds = useMemo(() => {
    if (!isLoaded) return 0;
    return getTodayFocusSeconds(state, snapshot.liveTotalFocusSeconds, new Date(nowMs));
  }, [isLoaded, state, snapshot.liveTotalFocusSeconds, nowMs]);

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      state,
      snapshot,
      todayFocusSeconds,
      isLoaded,
      justCompleted,
      showTimesUpOverlay,
      dismissCompleted,
      dismissTimesUpOverlay,
      setEnabled,
      toggleEnabled,
      toggleSound,
      start,
      pause,
      togglePlayPause,
      reset,
      setDurationMinutes,
      clearAll,
    }),
    [
      state,
      snapshot,
      todayFocusSeconds,
      isLoaded,
      justCompleted,
      showTimesUpOverlay,
      dismissCompleted,
      dismissTimesUpOverlay,
      setEnabled,
      toggleEnabled,
      toggleSound,
      start,
      pause,
      togglePlayPause,
      reset,
      setDurationMinutes,
      clearAll,
    ]
  );

  return <FocusTimerContext.Provider value={value}>{children}</FocusTimerContext.Provider>;
}

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error('useFocusTimer must be used within a FocusTimerProvider');
  }
  return ctx;
}
