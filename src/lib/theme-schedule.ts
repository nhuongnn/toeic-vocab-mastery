export type ThemeMode = 'light' | 'dark' | 'system' | 'schedule';

export interface ThemeScheduleConfig {
  lightStartTime: string; // "HH:mm"
  darkStartTime: string;  // "HH:mm"
  updatedAt?: string;     // ISO timestamp for cross-device sync
}

export interface ThemeSchedulePreset {
  id: string;
  label: string;
  description: string;
  lightStartTime: string;
  darkStartTime: string;
}

export const THEME_STORAGE_KEY = 'toeic_theme';
export const THEME_SCHEDULE_STORAGE_KEY = 'toeic_theme_schedule';

export const VALID_THEME_MODES: readonly ThemeMode[] = [
  'light',
  'dark',
  'system',
  'schedule',
];

export const DEFAULT_THEME_SCHEDULE: ThemeScheduleConfig = {
  lightStartTime: '06:00',
  darkStartTime: '18:00',
};

export const THEME_SCHEDULE_PRESETS: readonly ThemeSchedulePreset[] = [
  {
    id: 'day-night',
    label: 'Ban ngày / Ban đêm',
    description: '06:00 Sáng – 18:00 Tối',
    lightStartTime: '06:00',
    darkStartTime: '18:00',
  },
  {
    id: 'workday',
    label: 'Giờ hành chính',
    description: '07:00 Sáng – 19:00 Tối',
    lightStartTime: '07:00',
    darkStartTime: '19:00',
  },
  {
    id: 'late-sunset',
    label: 'Hoàng hôn muộn',
    description: '06:30 Sáng – 20:00 Tối',
    lightStartTime: '06:30',
    darkStartTime: '20:00',
  },
  {
    id: 'early-rest',
    label: 'Dịu mắt sớm',
    description: '08:00 Sáng – 17:30 Tối',
    lightStartTime: '08:00',
    darkStartTime: '17:30',
  },
];

const TIME_FORMAT_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && VALID_THEME_MODES.includes(value as ThemeMode);
}

export function isValidTimeString(value: unknown): value is string {
  return typeof value === 'string' && TIME_FORMAT_REGEX.test(value);
}

export function parseTimeToMinutes(time: string): number | null {
  const match = TIME_FORMAT_REGEX.exec(time);
  if (!match) return null;
  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  return hours * 60 + minutes;
}

export function sanitizeThemeSchedule(
  raw?: Partial<ThemeScheduleConfig> | null
): ThemeScheduleConfig {
  const lightStartTime = isValidTimeString(raw?.lightStartTime)
    ? raw.lightStartTime
    : DEFAULT_THEME_SCHEDULE.lightStartTime;

  let darkStartTime = isValidTimeString(raw?.darkStartTime)
    ? raw.darkStartTime
    : DEFAULT_THEME_SCHEDULE.darkStartTime;

  // Prevent degenerate schedule where light and dark start at the exact same minute
  if (lightStartTime === darkStartTime) {
    darkStartTime =
      lightStartTime === DEFAULT_THEME_SCHEDULE.darkStartTime
        ? DEFAULT_THEME_SCHEDULE.lightStartTime
        : DEFAULT_THEME_SCHEDULE.darkStartTime;
  }

  return {
    lightStartTime,
    darkStartTime,
    ...(typeof raw?.updatedAt === 'string' && raw.updatedAt
      ? { updatedAt: raw.updatedAt }
      : {}),
  };
}

/**
 * Resolves whether light or dark theme should be active at `now` according to `schedule`.
 * Interval semantics:
 * - lightStartTime is inclusive, darkStartTime is exclusive for Light mode.
 * - Supports overnight schedules where lightStartTime > darkStartTime.
 */
export function resolveScheduledTheme(
  schedule?: Partial<ThemeScheduleConfig> | null,
  now: Date = new Date()
): 'light' | 'dark' {
  const safe = sanitizeThemeSchedule(schedule);
  const lightMinutes = parseTimeToMinutes(safe.lightStartTime);
  const darkMinutes = parseTimeToMinutes(safe.darkStartTime);

  if (lightMinutes === null || darkMinutes === null || lightMinutes === darkMinutes) {
    return 'light';
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (lightMinutes < darkMinutes) {
    return nowMinutes >= lightMinutes && nowMinutes < darkMinutes ? 'light' : 'dark';
  }

  // Overnight wrap (e.g., light starts at 20:00, dark starts at 07:00)
  return nowMinutes >= lightMinutes || nowMinutes < darkMinutes ? 'light' : 'dark';
}

export interface NextThemeTransition {
  nextTheme: 'light' | 'dark';
  time: string;
  targetDate: Date;
  msUntil: number;
}

function getNextOccurrence(timeStr: string, now: Date): Date {
  const minutes = parseTimeToMinutes(timeStr) ?? 0;
  const target = new Date(now.getTime());
  target.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

export function getNextThemeTransition(
  schedule?: Partial<ThemeScheduleConfig> | null,
  now: Date = new Date()
): NextThemeTransition {
  const safe = sanitizeThemeSchedule(schedule);
  const nextLight = getNextOccurrence(safe.lightStartTime, now);
  const nextDark = getNextOccurrence(safe.darkStartTime, now);

  if (nextLight.getTime() <= nextDark.getTime()) {
    return {
      nextTheme: 'light',
      time: safe.lightStartTime,
      targetDate: nextLight,
      msUntil: Math.max(0, nextLight.getTime() - now.getTime()),
    };
  }

  return {
    nextTheme: 'dark',
    time: safe.darkStartTime,
    targetDate: nextDark,
    msUntil: Math.max(0, nextDark.getTime() - now.getTime()),
  };
}

export function formatDurationUntil(ms: number): string {
  if (ms <= 0) return 'ngay bây giờ';
  const totalMinutes = Math.ceil(ms / 60000);
  if (totalMinutes < 1) return 'dưới 1 phút';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} phút`;
  if (minutes === 0) return `${hours} giờ`;
  return `${hours} giờ ${minutes} phút`;
}

export function mergeThemeSchedule(
  local?: ThemeScheduleConfig,
  remote?: ThemeScheduleConfig
): ThemeScheduleConfig | undefined {
  if (!local && !remote) return undefined;
  if (!local) return sanitizeThemeSchedule(remote);
  if (!remote) return sanitizeThemeSchedule(local);

  const localTime = local.updatedAt ? new Date(local.updatedAt).getTime() : 0;
  const remoteTime = remote.updatedAt ? new Date(remote.updatedAt).getTime() : 0;

  if (localTime > remoteTime) {
    return sanitizeThemeSchedule(local);
  }
  return sanitizeThemeSchedule(remote);
}
