import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  DEFAULT_THEME_SCHEDULE,
  formatDurationUntil,
  getNextThemeTransition,
  isValidThemeMode,
  isValidTimeString,
  mergeThemeSchedule,
  parseTimeToMinutes,
  resolveScheduledTheme,
  sanitizeThemeSchedule,
} from '../theme-schedule.ts';

function makeLocalDate(hours, minutes, seconds = 0) {
  const d = new Date(2026, 5, 15, hours, minutes, seconds, 0);
  return d;
}

describe('Theme Schedule Utilities', () => {
  it('validates theme modes and HH:mm time strings', () => {
    assert.strictEqual(isValidThemeMode('light'), true);
    assert.strictEqual(isValidThemeMode('dark'), true);
    assert.strictEqual(isValidThemeMode('system'), true);
    assert.strictEqual(isValidThemeMode('schedule'), true);
    assert.strictEqual(isValidThemeMode('invalid'), false);
    assert.strictEqual(isValidThemeMode(null), false);

    assert.strictEqual(isValidTimeString('00:00'), true);
    assert.strictEqual(isValidTimeString('06:30'), true);
    assert.strictEqual(isValidTimeString('23:59'), true);
    assert.strictEqual(isValidTimeString('24:00'), false);
    assert.strictEqual(isValidTimeString('6:30'), false);
    assert.strictEqual(isValidTimeString('12:60'), false);
    assert.strictEqual(parseTimeToMinutes('06:30'), 390);
    assert.strictEqual(parseTimeToMinutes('bad'), null);
  });

  it('sanitizes invalid or identical schedules safely', () => {
    assert.deepStrictEqual(sanitizeThemeSchedule(null), DEFAULT_THEME_SCHEDULE);
    assert.deepStrictEqual(
      sanitizeThemeSchedule({ lightStartTime: 'bad', darkStartTime: '19:15' }),
      { lightStartTime: '06:00', darkStartTime: '19:15' }
    );
    const same = sanitizeThemeSchedule({
      lightStartTime: '07:00',
      darkStartTime: '07:00',
    });
    assert.notStrictEqual(same.lightStartTime, same.darkStartTime);
  });

  it('resolves daytime light and nighttime dark schedule accurately', () => {
    const schedule = { lightStartTime: '06:00', darkStartTime: '18:00' };

    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(5, 59)), 'dark');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(6, 0)), 'light');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(12, 30)), 'light');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(17, 59)), 'light');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(18, 0)), 'dark');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(23, 59)), 'dark');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(0, 0)), 'dark');
  });

  it('resolves overnight wrap schedules when lightStartTime > darkStartTime', () => {
    const schedule = { lightStartTime: '20:00', darkStartTime: '07:00' };

    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(6, 59)), 'light');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(7, 0)), 'dark');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(19, 59)), 'dark');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(20, 0)), 'light');
    assert.strictEqual(resolveScheduledTheme(schedule, makeLocalDate(23, 30)), 'light');
  });

  it('computes the next theme transition and duration accurately', () => {
    const schedule = { lightStartTime: '06:00', darkStartTime: '18:00' };

    const afternoon = getNextThemeTransition(schedule, makeLocalDate(15, 30, 0));
    assert.strictEqual(afternoon.nextTheme, 'dark');
    assert.strictEqual(afternoon.time, '18:00');
    assert.strictEqual(afternoon.msUntil, 150 * 60 * 1000);

    const exactBoundary = getNextThemeTransition(schedule, makeLocalDate(18, 0, 0));
    assert.strictEqual(exactBoundary.nextTheme, 'light');
    assert.strictEqual(exactBoundary.time, '06:00');
    assert.strictEqual(exactBoundary.msUntil, 12 * 60 * 60 * 1000);

    assert.strictEqual(formatDurationUntil(90 * 60 * 1000), '1 giờ 30 phút');
    assert.strictEqual(formatDurationUntil(45 * 60 * 1000), '45 phút');
  });

  it('merges theme schedules by updatedAt timestamp', () => {
    const older = {
      lightStartTime: '06:00',
      darkStartTime: '18:00',
      updatedAt: '2026-12-01T10:00:00.000Z',
    };
    const newer = {
      lightStartTime: '07:30',
      darkStartTime: '19:30',
      updatedAt: '2026-12-02T10:00:00.000Z',
    };

    assert.deepStrictEqual(mergeThemeSchedule(newer, older), newer);
    assert.deepStrictEqual(mergeThemeSchedule(older, newer), newer);
    assert.deepStrictEqual(mergeThemeSchedule(undefined, older), older);
    assert.strictEqual(mergeThemeSchedule(undefined, undefined), undefined);
  });
});
