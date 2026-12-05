export const FOCUS_TIMER_STORAGE_KEY = 'toeic_focus_timer_v1';
export const FOCUS_TIMER_POS_STORAGE_KEY = 'toeic_focus_timer_pos_v1';
export const TIMES_UP_OVERLAY_DURATION_MS = 3000;

export const DEFAULT_FOCUS_DURATION_MINUTES = 25;
export const MIN_FOCUS_DURATION_MINUTES = 1;
export const MAX_FOCUS_DURATION_MINUTES = 180;
export const FOCUS_DURATION_PRESETS = [15, 25, 45, 60] as const;
export const MAX_FOCUS_SESSIONS_HISTORY = 50;

export type FocusTimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export type CountdownUrgencyStage = 'normal' | 'stage-30' | 'stage-20' | 'stage-10';

export interface CountdownThemeColors {
  stage: Exclude<CountdownUrgencyStage, 'normal'>;
  label: string;
  textColor: string;
  surfaceBg: string;
  borderColor: string;
  progressColor: string;
  dotColor: string;
  badgeBg: string;
  badgeText: string;
}

export interface FocusSessionEntry {
  id: string;
  durationSeconds: number;
  targetSeconds: number;
  completed: boolean;
  startedAt: string;
  endedAt: string;
}

export interface FocusTimerState {
  enabled: boolean;
  soundEnabled: boolean;
  durationMinutes: number;
  remainingSeconds: number;
  remainingAtResumeSeconds: number;
  status: FocusTimerStatus;
  lastResumedAtMs: number | null;
  sessionStartedAt: string | null;
  currentSessionElapsedSeconds: number;
  totalFocusSeconds: number;
  completedSessions: number;
  sessions: FocusSessionEntry[];
  updatedAt: string;
}

export interface FocusTimerSnapshot {
  remainingSeconds: number;
  liveTotalFocusSeconds: number;
  liveSessionElapsedSeconds: number;
  isCompletedNow: boolean;
  progressPercent: number;
}

export function clampDurationMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_FOCUS_DURATION_MINUTES;
  const rounded = Math.round(minutes);
  return Math.max(MIN_FOCUS_DURATION_MINUTES, Math.min(MAX_FOCUS_DURATION_MINUTES, rounded));
}

export function createDefaultFocusTimerState(nowMs: number = Date.now()): FocusTimerState {
  const defaultSeconds = DEFAULT_FOCUS_DURATION_MINUTES * 60;
  return {
    enabled: false,
    soundEnabled: true,
    durationMinutes: DEFAULT_FOCUS_DURATION_MINUTES,
    remainingSeconds: defaultSeconds,
    remainingAtResumeSeconds: defaultSeconds,
    status: 'idle',
    lastResumedAtMs: null,
    sessionStartedAt: null,
    currentSessionElapsedSeconds: 0,
    totalFocusSeconds: 0,
    completedSessions: 0,
    sessions: [],
    updatedAt: new Date(nowMs).toISOString(),
  };
}

function sanitizeSessionEntry(raw: unknown): FocusSessionEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return null;
  const durationSeconds =
    typeof item.durationSeconds === 'number' && Number.isFinite(item.durationSeconds)
      ? Math.max(0, Math.floor(item.durationSeconds))
      : 0;
  const targetSeconds =
    typeof item.targetSeconds === 'number' && Number.isFinite(item.targetSeconds)
      ? Math.max(60, Math.floor(item.targetSeconds))
      : DEFAULT_FOCUS_DURATION_MINUTES * 60;

  return {
    id: item.id,
    durationSeconds,
    targetSeconds,
    completed: Boolean(item.completed),
    startedAt: typeof item.startedAt === 'string' ? item.startedAt : new Date().toISOString(),
    endedAt: typeof item.endedAt === 'string' ? item.endedAt : new Date().toISOString(),
  };
}

export function sanitizeFocusTimerState(
  raw: Partial<FocusTimerState> | null | undefined,
  nowMs: number = Date.now()
): FocusTimerState {
  const base = createDefaultFocusTimerState(nowMs);
  if (!raw || typeof raw !== 'object') return base;

  const durationMinutes =
    typeof raw.durationMinutes === 'number'
      ? clampDurationMinutes(raw.durationMinutes)
      : base.durationMinutes;
  const targetSeconds = durationMinutes * 60;

  const validStatuses: FocusTimerStatus[] = ['idle', 'running', 'paused', 'completed'];
  const status: FocusTimerStatus = validStatuses.includes(raw.status as FocusTimerStatus)
    ? (raw.status as FocusTimerStatus)
    : 'idle';

  const remainingSeconds =
    typeof raw.remainingSeconds === 'number' && Number.isFinite(raw.remainingSeconds)
      ? Math.max(0, Math.min(targetSeconds, Math.floor(raw.remainingSeconds)))
      : targetSeconds;

  const remainingAtResumeSeconds =
    typeof raw.remainingAtResumeSeconds === 'number' &&
    Number.isFinite(raw.remainingAtResumeSeconds)
      ? Math.max(0, Math.min(targetSeconds, Math.floor(raw.remainingAtResumeSeconds)))
      : remainingSeconds;

  const lastResumedAtMs =
    status === 'running' &&
    typeof raw.lastResumedAtMs === 'number' &&
    Number.isFinite(raw.lastResumedAtMs)
      ? raw.lastResumedAtMs
      : null;

  const totalFocusSeconds =
    typeof raw.totalFocusSeconds === 'number' && Number.isFinite(raw.totalFocusSeconds)
      ? Math.max(0, Math.floor(raw.totalFocusSeconds))
      : 0;

  const currentSessionElapsedSeconds =
    typeof raw.currentSessionElapsedSeconds === 'number' &&
    Number.isFinite(raw.currentSessionElapsedSeconds)
      ? Math.max(0, Math.floor(raw.currentSessionElapsedSeconds))
      : 0;

  const completedSessions =
    typeof raw.completedSessions === 'number' && Number.isFinite(raw.completedSessions)
      ? Math.max(0, Math.floor(raw.completedSessions))
      : 0;

  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions
        .map(sanitizeSessionEntry)
        .filter((s): s is FocusSessionEntry => s !== null)
        .slice(0, MAX_FOCUS_SESSIONS_HISTORY)
    : [];

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : false,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
    durationMinutes,
    remainingSeconds,
    remainingAtResumeSeconds,
    status: status === 'running' && lastResumedAtMs === null ? 'paused' : status,
    lastResumedAtMs,
    sessionStartedAt: typeof raw.sessionStartedAt === 'string' ? raw.sessionStartedAt : null,
    currentSessionElapsedSeconds,
    totalFocusSeconds,
    completedSessions,
    sessions,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
  };
}

/**
 * Computes live countdown & total focus time at `nowMs` without mutating state.
 */
export function getLiveFocusTimerSnapshot(
  state: FocusTimerState,
  nowMs: number = Date.now()
): FocusTimerSnapshot {
  const targetSeconds = Math.max(60, state.durationMinutes * 60);

  if (state.status !== 'running' || state.lastResumedAtMs === null) {
    const remaining = Math.max(0, Math.min(targetSeconds, state.remainingSeconds));
    const progressPercent = Math.round(((targetSeconds - remaining) / targetSeconds) * 100);
    return {
      remainingSeconds: remaining,
      liveTotalFocusSeconds: state.totalFocusSeconds,
      liveSessionElapsedSeconds: state.currentSessionElapsedSeconds,
      isCompletedNow: state.status === 'completed',
      progressPercent: Math.max(0, Math.min(100, progressPercent)),
    };
  }

  const elapsedSinceResume = Math.max(0, Math.floor((nowMs - state.lastResumedAtMs) / 1000));
  const runElapsed = Math.min(state.remainingAtResumeSeconds, elapsedSinceResume);
  const remaining = Math.max(0, state.remainingAtResumeSeconds - elapsedSinceResume);
  const progressPercent = Math.round(((targetSeconds - remaining) / targetSeconds) * 100);

  return {
    remainingSeconds: remaining,
    liveTotalFocusSeconds: state.totalFocusSeconds + runElapsed,
    liveSessionElapsedSeconds: state.currentSessionElapsedSeconds + runElapsed,
    isCompletedNow: remaining === 0,
    progressPercent: Math.max(0, Math.min(100, progressPercent)),
  };
}

export function startFocusTimer(
  state: FocusTimerState,
  nowMs: number = Date.now()
): FocusTimerState {
  if (state.status === 'running') return state;

  const targetSeconds = state.durationMinutes * 60;
  const startingFromFresh = state.status === 'completed' || state.remainingSeconds <= 0;
  const nextRemaining = startingFromFresh ? targetSeconds : state.remainingSeconds;
  const nextSessionElapsed = startingFromFresh ? 0 : state.currentSessionElapsedSeconds;
  const nextSessionStart = startingFromFresh
    ? new Date(nowMs).toISOString()
    : state.sessionStartedAt || new Date(nowMs).toISOString();

  return {
    ...state,
    status: 'running',
    remainingSeconds: nextRemaining,
    remainingAtResumeSeconds: nextRemaining,
    lastResumedAtMs: nowMs,
    sessionStartedAt: nextSessionStart,
    currentSessionElapsedSeconds: nextSessionElapsed,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export function pauseFocusTimer(
  state: FocusTimerState,
  nowMs: number = Date.now()
): FocusTimerState {
  if (state.status !== 'running') return state;

  const snapshot = getLiveFocusTimerSnapshot(state, nowMs);
  if (snapshot.isCompletedNow) {
    return completeFocusTimer(state, nowMs);
  }

  return {
    ...state,
    status: 'paused',
    remainingSeconds: snapshot.remainingSeconds,
    remainingAtResumeSeconds: snapshot.remainingSeconds,
    lastResumedAtMs: null,
    currentSessionElapsedSeconds: snapshot.liveSessionElapsedSeconds,
    totalFocusSeconds: snapshot.liveTotalFocusSeconds,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export function completeFocusTimer(
  state: FocusTimerState,
  nowMs: number = Date.now()
): FocusTimerState {
  if (state.status === 'completed') return state;

  const snapshot = getLiveFocusTimerSnapshot(state, nowMs);
  const targetSeconds = state.durationMinutes * 60;
  const sessionDuration = Math.max(1, snapshot.liveSessionElapsedSeconds);
  const endedAt = new Date(nowMs).toISOString();
  const startedAt =
    state.sessionStartedAt || new Date(nowMs - sessionDuration * 1000).toISOString();

  const entry: FocusSessionEntry = {
    id: `focus_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    durationSeconds: sessionDuration,
    targetSeconds,
    completed: true,
    startedAt,
    endedAt,
  };

  return {
    ...state,
    status: 'completed',
    remainingSeconds: 0,
    remainingAtResumeSeconds: 0,
    lastResumedAtMs: null,
    sessionStartedAt: null,
    currentSessionElapsedSeconds: 0,
    totalFocusSeconds: snapshot.liveTotalFocusSeconds,
    completedSessions: state.completedSessions + 1,
    sessions: [entry, ...state.sessions].slice(0, MAX_FOCUS_SESSIONS_HISTORY),
    updatedAt: endedAt,
  };
}

/**
 * Resets the current countdown to the configured duration from the beginning,
 * preserving previously accumulated focus time (and logging partial sessions >= 10s).
 */
export function resetFocusTimer(
  state: FocusTimerState,
  nowMs: number = Date.now()
): FocusTimerState {
  const snapshot = getLiveFocusTimerSnapshot(state, nowMs);
  const targetSeconds = state.durationMinutes * 60;
  const endedAt = new Date(nowMs).toISOString();

  let nextSessions = state.sessions;
  if (state.status !== 'completed' && snapshot.liveSessionElapsedSeconds >= 10) {
    const partialEntry: FocusSessionEntry = {
      id: `focus_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
      durationSeconds: snapshot.liveSessionElapsedSeconds,
      targetSeconds,
      completed: false,
      startedAt:
        state.sessionStartedAt ||
        new Date(nowMs - snapshot.liveSessionElapsedSeconds * 1000).toISOString(),
      endedAt,
    };
    nextSessions = [partialEntry, ...state.sessions].slice(0, MAX_FOCUS_SESSIONS_HISTORY);
  }

  return {
    ...state,
    status: 'idle',
    remainingSeconds: targetSeconds,
    remainingAtResumeSeconds: targetSeconds,
    lastResumedAtMs: null,
    sessionStartedAt: null,
    currentSessionElapsedSeconds: 0,
    totalFocusSeconds: snapshot.liveTotalFocusSeconds,
    sessions: nextSessions,
    updatedAt: endedAt,
  };
}

/**
 * Updates the configured countdown duration in minutes and prepares a fresh countdown.
 */
export function setFocusTimerDuration(
  state: FocusTimerState,
  minutes: number,
  nowMs: number = Date.now()
): FocusTimerState {
  const clamped = clampDurationMinutes(minutes);
  const nextSeconds = clamped * 60;

  // Commit any active elapsed time before resetting to the new duration
  const snapshot = getLiveFocusTimerSnapshot(state, nowMs);
  const endedAt = new Date(nowMs).toISOString();

  let nextSessions = state.sessions;
  if (
    (state.status === 'running' || state.status === 'paused') &&
    snapshot.liveSessionElapsedSeconds >= 10
  ) {
    const partialEntry: FocusSessionEntry = {
      id: `focus_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
      durationSeconds: snapshot.liveSessionElapsedSeconds,
      targetSeconds: state.durationMinutes * 60,
      completed: false,
      startedAt:
        state.sessionStartedAt ||
        new Date(nowMs - snapshot.liveSessionElapsedSeconds * 1000).toISOString(),
      endedAt,
    };
    nextSessions = [partialEntry, ...state.sessions].slice(0, MAX_FOCUS_SESSIONS_HISTORY);
  }

  return {
    ...state,
    durationMinutes: clamped,
    remainingSeconds: nextSeconds,
    remainingAtResumeSeconds: nextSeconds,
    status: 'idle',
    lastResumedAtMs: null,
    sessionStartedAt: null,
    currentSessionElapsedSeconds: 0,
    totalFocusSeconds: snapshot.liveTotalFocusSeconds,
    sessions: nextSessions,
    updatedAt: endedAt,
  };
}

/**
 * Enables or disables the focus timer feature.
 * When disabled while running, safely pauses and commits elapsed time first.
 */
export function setFocusTimerEnabled(
  state: FocusTimerState,
  enabled: boolean,
  nowMs: number = Date.now()
): FocusTimerState {
  if (state.enabled === enabled) return state;

  if (!enabled && state.status === 'running') {
    const paused = pauseFocusTimer(state, nowMs);
    return {
      ...paused,
      enabled: false,
      updatedAt: new Date(nowMs).toISOString(),
    };
  }

  return {
    ...state,
    enabled,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

/**
 * Clears all accumulated focus time and session history, and resets the active timer to idle.
 */
export function clearAllFocusHistory(
  state: FocusTimerState,
  nowMs: number = Date.now()
): FocusTimerState {
  const targetSeconds = state.durationMinutes * 60;
  return {
    ...state,
    status: 'idle',
    remainingSeconds: targetSeconds,
    remainingAtResumeSeconds: targetSeconds,
    lastResumedAtMs: null,
    sessionStartedAt: null,
    currentSessionElapsedSeconds: 0,
    totalFocusSeconds: 0,
    completedSessions: 0,
    sessions: [],
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export function getCountdownUrgencyStage(
  remainingSeconds: number,
  status: FocusTimerStatus
): CountdownUrgencyStage {
  if (status !== 'running' && status !== 'paused') {
    return 'normal';
  }
  const safe = Math.floor(remainingSeconds);
  if (safe <= 0 || safe > 30) {
    return 'normal';
  }
  if (safe > 20) {
    return 'stage-30';
  }
  if (safe > 10) {
    return 'stage-20';
  }
  return 'stage-10';
}

const COUNTDOWN_STAGE_PALETTES: Record<
  'light' | 'dark',
  Record<Exclude<CountdownUrgencyStage, 'normal'>, CountdownThemeColors>
> = {
  dark: {
    'stage-30': {
      stage: 'stage-30',
      label: '30s cuối',
      textColor: '#22d3ee',
      surfaceBg: 'rgba(8, 145, 178, 0.14)',
      borderColor: 'rgba(34, 211, 238, 0.45)',
      progressColor: '#06b6d4',
      dotColor: '#22d3ee',
      badgeBg: 'rgba(6, 182, 212, 0.18)',
      badgeText: '#67e8f9',
    },
    'stage-20': {
      stage: 'stage-20',
      label: '20s cuối',
      textColor: '#fbbf24',
      surfaceBg: 'rgba(217, 119, 6, 0.16)',
      borderColor: 'rgba(251, 191, 36, 0.5)',
      progressColor: '#f59e0b',
      dotColor: '#fbbf24',
      badgeBg: 'rgba(245, 158, 11, 0.2)',
      badgeText: '#fde68a',
    },
    'stage-10': {
      stage: 'stage-10',
      label: '10s cuối',
      textColor: '#fb7185',
      surfaceBg: 'rgba(225, 29, 72, 0.18)',
      borderColor: 'rgba(251, 113, 133, 0.55)',
      progressColor: '#f43f5e',
      dotColor: '#fb7185',
      badgeBg: 'rgba(244, 63, 94, 0.22)',
      badgeText: '#fecdd3',
    },
  },
  light: {
    'stage-30': {
      stage: 'stage-30',
      label: '30s cuối',
      textColor: '#0f766e',
      surfaceBg: '#f0fdfa',
      borderColor: '#5eead4',
      progressColor: '#0d9488',
      dotColor: '#0d9488',
      badgeBg: '#ccfbf1',
      badgeText: '#115e59',
    },
    'stage-20': {
      stage: 'stage-20',
      label: '20s cuối',
      textColor: '#b45309',
      surfaceBg: '#fffbeb',
      borderColor: '#fcd34d',
      progressColor: '#d97706',
      dotColor: '#d97706',
      badgeBg: '#fef3c7',
      badgeText: '#92400e',
    },
    'stage-10': {
      stage: 'stage-10',
      label: '10s cuối',
      textColor: '#be123c',
      surfaceBg: '#fff1f2',
      borderColor: '#fda4af',
      progressColor: '#e11d48',
      dotColor: '#e11d48',
      badgeBg: '#ffe4e6',
      badgeText: '#9f1239',
    },
  },
};

export function getCountdownThemeColors(
  remainingSeconds: number,
  status: FocusTimerStatus,
  resolvedTheme: 'light' | 'dark'
): CountdownThemeColors | null {
  const stage = getCountdownUrgencyStage(remainingSeconds, status);
  if (stage === 'normal') return null;
  return COUNTDOWN_STAGE_PALETTES[resolvedTheme][stage];
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${mins
      .toString()
      .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function formatFocusDurationSummary(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe === 0) return '0 giây';
  if (safe < 60) return `${safe} giây`;

  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`;
  }
  return secs > 0 && mins < 10 ? `${mins} phút ${secs} giây` : `${mins} phút`;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayFocusSeconds(
  state: FocusTimerState,
  liveTotalFocusSeconds: number,
  now: Date = new Date()
): number {
  const todayKey = getLocalDateKey(now);
  const historyToday = state.sessions.reduce((acc, s) => {
    if (s.endedAt) {
      const parsed = new Date(s.endedAt);
      if (!Number.isNaN(parsed.getTime()) && getLocalDateKey(parsed) === todayKey) {
        return acc + s.durationSeconds;
      }
    }
    return acc;
  }, 0);

  const liveActiveSession = Math.max(
    0,
    liveTotalFocusSeconds - state.totalFocusSeconds + state.currentSessionElapsedSeconds
  );

  return Math.min(liveTotalFocusSeconds, historyToday + liveActiveSession);
}

export function loadFocusTimerState(nowMs: number = Date.now()): FocusTimerState {
  if (typeof window === 'undefined') return createDefaultFocusTimerState(nowMs);
  try {
    const raw = localStorage.getItem(FOCUS_TIMER_STORAGE_KEY);
    if (!raw) return createDefaultFocusTimerState(nowMs);
    const parsed = JSON.parse(raw) as Partial<FocusTimerState>;
    const sanitized = sanitizeFocusTimerState(parsed, nowMs);

    // If timer was running and already passed target while page was closed, settle completion cleanly
    if (sanitized.status === 'running') {
      const snapshot = getLiveFocusTimerSnapshot(sanitized, nowMs);
      if (snapshot.isCompletedNow) {
        return completeFocusTimer(sanitized, nowMs);
      }
    }
    return sanitized;
  } catch {
    return createDefaultFocusTimerState(nowMs);
  }
}

export function saveFocusTimerState(state: FocusTimerState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FOCUS_TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

/**
 * Plays a gentle two-tone chime using Web Audio API when countdown finishes.
 */
export function playFocusCompletionChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = ctx.currentTime + idx * 0.14;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.14, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.48);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {}
}
