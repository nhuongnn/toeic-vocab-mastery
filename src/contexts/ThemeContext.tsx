'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useRef,
  useSyncExternalStore,
} from 'react';
import { useProgress } from './ProgressContext';
import {
  DEFAULT_THEME_SCHEDULE,
  THEME_SCHEDULE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  ThemeMode,
  ThemeScheduleConfig,
  getNextThemeTransition,
  isValidThemeMode,
  resolveScheduledTheme,
  sanitizeThemeSchedule,
} from '@/lib/theme-schedule';

export type { ThemeMode, ThemeScheduleConfig };

interface ThemeContextType {
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  themeSchedule: ThemeScheduleConfig;
  setTheme: (theme: ThemeMode) => void;
  setThemeSchedule: (schedule: ThemeScheduleConfig, activateSchedule?: boolean) => void;
  toggleTheme: () => void;
}

interface ThemeSnapshot {
  theme: ThemeMode;
  themeSchedule: ThemeScheduleConfig;
  resolvedTheme: 'light' | 'dark';
}

const SERVER_SNAPSHOT: ThemeSnapshot = {
  theme: 'light',
  themeSchedule: DEFAULT_THEME_SCHEDULE,
  resolvedTheme: 'light',
};

let cachedClientSnapshot: ThemeSnapshot =
  typeof window !== 'undefined' ? readThemeFromStorage() : SERVER_SNAPSHOT;
const storeListeners = new Set<() => void>();

function resolveMode(
  mode: ThemeMode,
  schedule: ThemeScheduleConfig
): 'light' | 'dark' {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  if (mode === 'schedule') return resolveScheduledTheme(schedule);
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'light';
}

function readThemeFromStorage(): ThemeSnapshot {
  if (typeof window === 'undefined') return SERVER_SNAPSHOT;

  let theme: ThemeMode = 'light';
  let themeSchedule: ThemeScheduleConfig = DEFAULT_THEME_SCHEDULE;

  try {
    const storedSchedule = localStorage.getItem(THEME_SCHEDULE_STORAGE_KEY);
    if (storedSchedule) {
      themeSchedule = sanitizeThemeSchedule(JSON.parse(storedSchedule));
    }

    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    const rawProgress = localStorage.getItem('toeic_vocab_mastery_v1');
    const parsedProgress = rawProgress ? JSON.parse(rawProgress) : null;

    if (!storedSchedule && parsedProgress?.preferences?.themeSchedule) {
      themeSchedule = sanitizeThemeSchedule(
        parsedProgress.preferences.themeSchedule
      );
    }

    if (isValidThemeMode(stored)) {
      theme = stored;
    } else if (isValidThemeMode(parsedProgress?.preferences?.theme)) {
      theme = parsedProgress.preferences.theme;
    }
  } catch {
    theme = 'light';
    themeSchedule = DEFAULT_THEME_SCHEDULE;
  }

  return {
    theme,
    themeSchedule,
    resolvedTheme: resolveMode(theme, themeSchedule),
  };
}

function areSnapshotsEqual(a: ThemeSnapshot, b: ThemeSnapshot): boolean {
  return (
    a.theme === b.theme &&
    a.resolvedTheme === b.resolvedTheme &&
    a.themeSchedule.lightStartTime === b.themeSchedule.lightStartTime &&
    a.themeSchedule.darkStartTime === b.themeSchedule.darkStartTime &&
    a.themeSchedule.updatedAt === b.themeSchedule.updatedAt
  );
}

function refreshClientSnapshot(): boolean {
  const next = readThemeFromStorage();
  if (!areSnapshotsEqual(cachedClientSnapshot, next)) {
    cachedClientSnapshot = next;
    storeListeners.forEach((listener) => listener());
    return true;
  }
  return false;
}

function subscribeThemeStore(listener: () => void): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

function getClientSnapshot(): ThemeSnapshot {
  return cachedClientSnapshot;
}

function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

function applyResolvedThemeToDom(resolved: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const body = document.body;

  if (resolved === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
    if (body) {
      body.classList.add('dark');
      body.classList.remove('light');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', '#020617');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
    if (body) {
      body.classList.remove('dark');
      body.classList.add('light');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', '#f4f6f9');
  }
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { updatePreferences } = useProgress();
  const snapshot = useSyncExternalStore(
    subscribeThemeStore,
    getClientSnapshot,
    getServerSnapshot
  );

  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerThemeTransition = useCallback(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.add('theme-transition');
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = setTimeout(() => {
      document.documentElement.classList.remove('theme-transition');
      transitionTimerRef.current = null;
    }, 300);
  }, []);

  // Sync DOM attributes & classes with resolvedTheme
  useEffect(() => {
    applyResolvedThemeToDom(snapshot.resolvedTheme);
  }, [snapshot.resolvedTheme]);

  // Listen to OS system preference changes and cross-tab / ProgressContext sync events
  useEffect(() => {
    refreshClientSnapshot();

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = () => {
      if (cachedClientSnapshot.theme === 'system') {
        refreshClientSnapshot();
      }
    };

    const handleStorageOrSync = () => {
      refreshClientSnapshot();
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    window.addEventListener('storage', handleStorageOrSync);
    window.addEventListener('toeic-theme-synced', handleStorageOrSync);

    return () => {
      mediaQuery.removeEventListener('change', handleSystemChange);
      window.removeEventListener('storage', handleStorageOrSync);
      window.removeEventListener('toeic-theme-synced', handleStorageOrSync);
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  // Automatic real-time switching when theme === 'schedule'
  useEffect(() => {
    if (snapshot.theme !== 'schedule') return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const checkAndApplySchedule = () => {
      if (cancelled || cachedClientSnapshot.theme !== 'schedule') return;
      const expected = resolveScheduledTheme(
        cachedClientSnapshot.themeSchedule
      );
      if (expected !== cachedClientSnapshot.resolvedTheme) {
        triggerThemeTransition();
        refreshClientSnapshot();
      }
    };

    const scheduleNextTick = () => {
      if (cancelled || cachedClientSnapshot.theme !== 'schedule') return;
      const next = getNextThemeTransition(cachedClientSnapshot.themeSchedule);
      // Wake up right after boundary, or at least once per minute for sleep/clock drift
      const delay = Math.min(Math.max(next.msUntil + 100, 1000), 60_000);
      timer = setTimeout(() => {
        checkAndApplySchedule();
        scheduleNextTick();
      }, delay);
    };

    scheduleNextTick();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkAndApplySchedule();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [snapshot.theme, snapshot.themeSchedule, triggerThemeTransition]);

  const setTheme = useCallback(
    (newTheme: ThemeMode) => {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
      } catch (e) {
        console.error('Failed to save theme preference:', e);
      }

      triggerThemeTransition();
      refreshClientSnapshot();
      applyResolvedThemeToDom(
        resolveMode(newTheme, cachedClientSnapshot.themeSchedule)
      );
      updatePreferences({ theme: newTheme });
    },
    [triggerThemeTransition, updatePreferences]
  );

  const setThemeSchedule = useCallback(
    (nextSchedule: ThemeScheduleConfig, activateSchedule = false) => {
      const sanitized: ThemeScheduleConfig = {
        ...sanitizeThemeSchedule(nextSchedule),
        updatedAt: new Date().toISOString(),
      };

      try {
        localStorage.setItem(
          THEME_SCHEDULE_STORAGE_KEY,
          JSON.stringify(sanitized)
        );
        if (activateSchedule) {
          localStorage.setItem(THEME_STORAGE_KEY, 'schedule');
        }
      } catch (e) {
        console.error('Failed to save theme schedule:', e);
      }

      if (activateSchedule || cachedClientSnapshot.theme === 'schedule') {
        triggerThemeTransition();
      }

      refreshClientSnapshot();
      applyResolvedThemeToDom(
        resolveMode(
          activateSchedule ? 'schedule' : cachedClientSnapshot.theme,
          sanitized
        )
      );

      if (activateSchedule) {
        updatePreferences({ theme: 'schedule', themeSchedule: sanitized });
      } else {
        updatePreferences({ themeSchedule: sanitized });
      }
    },
    [triggerThemeTransition, updatePreferences]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode =
      snapshot.resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }, [snapshot.resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme: snapshot.theme,
        resolvedTheme: snapshot.resolvedTheme,
        themeSchedule: snapshot.themeSchedule,
        setTheme,
        setThemeSchedule,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
