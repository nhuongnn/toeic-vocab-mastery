import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  DEFAULT_FOCUS_DURATION_MINUTES,
  MAX_FOCUS_DURATION_MINUTES,
  MIN_FOCUS_DURATION_MINUTES,
  clearAllFocusHistory,
  completeFocusTimer,
  createDefaultFocusTimerState,
  formatCountdown,
  formatFocusDurationSummary,
  getLiveFocusTimerSnapshot,
  getTodayFocusSeconds,
  pauseFocusTimer,
  resetFocusTimer,
  sanitizeFocusTimerState,
  setFocusTimerDuration,
  setFocusTimerEnabled,
  startFocusTimer,
} from '../focus-timer.ts';

describe('Focus Countdown Timer Utilities', () => {
  it('defaults to disabled (enabled = false) with 25-minute duration', () => {
    const state = createDefaultFocusTimerState(1_000_000);
    assert.strictEqual(state.enabled, false);
    assert.strictEqual(state.durationMinutes, DEFAULT_FOCUS_DURATION_MINUTES);
    assert.strictEqual(state.remainingSeconds, DEFAULT_FOCUS_DURATION_MINUTES * 60);
    assert.strictEqual(state.status, 'idle');
    assert.strictEqual(state.totalFocusSeconds, 0);
    assert.strictEqual(state.completedSessions, 0);
    assert.deepStrictEqual(state.sessions, []);
  });

  it('allows setting duration with clamping and resets countdown cleanly', () => {
    let state = createDefaultFocusTimerState(1000);
    state = setFocusTimerDuration(state, 45, 2000);
    assert.strictEqual(state.durationMinutes, 45);
    assert.strictEqual(state.remainingSeconds, 45 * 60);
    assert.strictEqual(state.status, 'idle');

    state = setFocusTimerDuration(state, 0, 3000);
    assert.strictEqual(state.durationMinutes, MIN_FOCUS_DURATION_MINUTES);
    assert.strictEqual(state.remainingSeconds, MIN_FOCUS_DURATION_MINUTES * 60);

    state = setFocusTimerDuration(state, 999, 4000);
    assert.strictEqual(state.durationMinutes, MAX_FOCUS_DURATION_MINUTES);
    assert.strictEqual(state.remainingSeconds, MAX_FOCUS_DURATION_MINUTES * 60);
  });

  it('tracks live elapsed countdown, pause/resume, and total focus time without double counting', () => {
    let state = createDefaultFocusTimerState(0);
    state = setFocusTimerEnabled(state, true, 0);
    state = setFocusTimerDuration(state, 10, 0); // 600s

    // Start at t = 1000ms
    state = startFocusTimer(state, 1000);
    assert.strictEqual(state.status, 'running');

    // After 30 seconds (t = 31000ms)
    const snap1 = getLiveFocusTimerSnapshot(state, 31_000);
    assert.strictEqual(snap1.remainingSeconds, 570);
    assert.strictEqual(snap1.liveTotalFocusSeconds, 30);
    assert.strictEqual(snap1.isCompletedNow, false);

    // Pause at t = 31000ms
    state = pauseFocusTimer(state, 31_000);
    assert.strictEqual(state.status, 'paused');
    assert.strictEqual(state.remainingSeconds, 570);
    assert.strictEqual(state.totalFocusSeconds, 30);

    // Waiting while paused should not accumulate extra time
    const snapPaused = getLiveFocusTimerSnapshot(state, 100_000);
    assert.strictEqual(snapPaused.remainingSeconds, 570);
    assert.strictEqual(snapPaused.liveTotalFocusSeconds, 30);

    // Resume at t = 100000ms and run for 15s (to t = 115000ms)
    state = startFocusTimer(state, 100_000);
    const snap2 = getLiveFocusTimerSnapshot(state, 115_000);
    assert.strictEqual(snap2.remainingSeconds, 555);
    assert.strictEqual(snap2.liveTotalFocusSeconds, 45);
  });

  it('supports resetting from scratch while preserving accumulated total time', () => {
    let state = createDefaultFocusTimerState(0);
    state = setFocusTimerDuration(state, 5, 0); // 300s
    state = startFocusTimer(state, 1000);

    // Run for 25s, then reset
    state = resetFocusTimer(state, 26_000);
    assert.strictEqual(state.status, 'idle');
    assert.strictEqual(state.remainingSeconds, 300);
    assert.strictEqual(state.totalFocusSeconds, 25);
    assert.strictEqual(state.sessions.length, 1);
    assert.strictEqual(state.sessions[0].completed, false);
    assert.strictEqual(state.sessions[0].durationSeconds, 25);
  });

  it('completes countdown at 0, increments completedSessions, and logs session', () => {
    let state = createDefaultFocusTimerState(0);
    state = setFocusTimerDuration(state, 1, 0); // 60s
    state = startFocusTimer(state, 1000);

    const snapDone = getLiveFocusTimerSnapshot(state, 65_000);
    assert.strictEqual(snapDone.remainingSeconds, 0);
    assert.strictEqual(snapDone.isCompletedNow, true);
    assert.strictEqual(snapDone.liveTotalFocusSeconds, 60);

    state = completeFocusTimer(state, 65_000);
    assert.strictEqual(state.status, 'completed');
    assert.strictEqual(state.remainingSeconds, 0);
    assert.strictEqual(state.totalFocusSeconds, 60);
    assert.strictEqual(state.completedSessions, 1);
    assert.strictEqual(state.sessions.length, 1);
    assert.strictEqual(state.sessions[0].completed, true);
    assert.strictEqual(state.sessions[0].durationSeconds, 60);
  });

  it('pauses and saves elapsed time when quick-disabled while running', () => {
    let state = createDefaultFocusTimerState(0);
    state = setFocusTimerEnabled(state, true, 0);
    state = startFocusTimer(state, 0);

    state = setFocusTimerEnabled(state, false, 12_000);
    assert.strictEqual(state.enabled, false);
    assert.strictEqual(state.status, 'paused');
    assert.strictEqual(state.totalFocusSeconds, 12);
    assert.strictEqual(state.remainingSeconds, DEFAULT_FOCUS_DURATION_MINUTES * 60 - 12);
  });

  it('clears all accumulated total time and history cleanly', () => {
    let state = createDefaultFocusTimerState(0);
    state = setFocusTimerEnabled(state, true, 0);
    state = setFocusTimerDuration(state, 2, 0);
    state = startFocusTimer(state, 0);
    state = completeFocusTimer(state, 120_000);

    assert.strictEqual(state.totalFocusSeconds, 120);
    assert.strictEqual(state.completedSessions, 1);
    assert.strictEqual(state.sessions.length, 1);

    state = clearAllFocusHistory(state, 125_000);
    assert.strictEqual(state.enabled, true);
    assert.strictEqual(state.durationMinutes, 2);
    assert.strictEqual(state.status, 'idle');
    assert.strictEqual(state.remainingSeconds, 120);
    assert.strictEqual(state.totalFocusSeconds, 0);
    assert.strictEqual(state.completedSessions, 0);
    assert.deepStrictEqual(state.sessions, []);
  });

  it('sanitizes malformed persisted state safely with enabled defaulting to false', () => {
    const sanitized = sanitizeFocusTimerState({
      durationMinutes: -10,
      totalFocusSeconds: -50,
      status: 'running',
      lastResumedAtMs: null,
    });
    assert.strictEqual(sanitized.enabled, false);
    assert.strictEqual(sanitized.durationMinutes, MIN_FOCUS_DURATION_MINUTES);
    assert.strictEqual(sanitized.totalFocusSeconds, 0);
    assert.strictEqual(sanitized.status, 'paused');
  });

  it('formats countdowns, duration summaries, and computes today focus time', () => {
    assert.strictEqual(formatCountdown(0), '00:00');
    assert.strictEqual(formatCountdown(125), '02:05');
    assert.strictEqual(formatCountdown(3661), '01:01:01');

    assert.strictEqual(formatFocusDurationSummary(0), '0 giây');
    assert.strictEqual(formatFocusDurationSummary(45), '45 giây');
    assert.strictEqual(formatFocusDurationSummary(1500), '25 phút');
    assert.strictEqual(formatFocusDurationSummary(5400), '1 giờ 30 phút');

    const now = new Date(2026, 11, 5, 18, 0, 0);
    let state = createDefaultFocusTimerState(now.getTime());
    state = setFocusTimerDuration(state, 1, now.getTime());
    state = startFocusTimer(state, now.getTime());
    state = completeFocusTimer(state, now.getTime() + 60_000);

    const todaySec = getTodayFocusSeconds(
      state,
      state.totalFocusSeconds,
      new Date(now.getTime() + 60_000)
    );
    assert.strictEqual(todaySec, 60);
  });
});
