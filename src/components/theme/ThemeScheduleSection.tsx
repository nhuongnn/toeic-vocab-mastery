'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock,
  Sun,
  Moon,
  Sparkles,
  Check,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import {
  DEFAULT_THEME_SCHEDULE,
  THEME_SCHEDULE_PRESETS,
  formatDurationUntil,
  getNextThemeTransition,
  isValidTimeString,
  parseTimeToMinutes,
  resolveScheduledTheme,
} from '@/lib/theme-schedule';

interface ThemeScheduleSectionProps {
  onShowToast?: (message: string) => void;
}

export function ThemeScheduleSection({ onShowToast }: ThemeScheduleSectionProps) {
  const { theme, resolvedTheme, themeSchedule, setTheme, setThemeSchedule } =
    useTheme();

  const [draft, setDraft] = useState<{ light: string; dark: string } | null>(
    null
  );
  const [now, setNow] = useState<Date>(() => new Date());

  const lightInput = draft?.light ?? themeSchedule.lightStartTime;
  const darkInput = draft?.dark ?? themeSchedule.darkStartTime;

  // Refresh live clock/countdown every 30s while settings tab is open
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  const isScheduleActive = theme === 'schedule';
  const hasSameTimeError =
    isValidTimeString(lightInput) &&
    isValidTimeString(darkInput) &&
    lightInput === darkInput;

  const isDraftValid =
    isValidTimeString(lightInput) &&
    isValidTimeString(darkInput) &&
    lightInput !== darkInput;

  const effectiveSchedule = isDraftValid
    ? { lightStartTime: lightInput, darkStartTime: darkInput }
    : themeSchedule;

  const scheduledResolved = resolveScheduledTheme(effectiveSchedule, now);
  const nextTransition = getNextThemeTransition(effectiveSchedule, now);

  const handleToggleSchedule = () => {
    if (isScheduleActive) {
      setTheme(resolvedTheme);
      onShowToast?.('Đã tắt tự động chuyển giao diện theo lịch trình');
    } else {
      if (isDraftValid) {
        setThemeSchedule(
          { lightStartTime: lightInput, darkStartTime: darkInput },
          true
        );
        setDraft(null);
      } else {
        setTheme('schedule');
      }
      onShowToast?.('Đã bật tự động chuyển giao diện theo lịch trình');
    }
  };

  const handleTimeChange = (kind: 'light' | 'dark', value: string) => {
    const nextLight = kind === 'light' ? value : lightInput;
    const nextDark = kind === 'dark' ? value : darkInput;

    if (
      isValidTimeString(nextLight) &&
      isValidTimeString(nextDark) &&
      nextLight !== nextDark
    ) {
      setDraft(null);
      setThemeSchedule(
        { lightStartTime: nextLight, darkStartTime: nextDark },
        false
      );
      if (isScheduleActive) {
        onShowToast?.(
          `Đã cập nhật lịch: Sáng ${nextLight} • Tối ${nextDark}`
        );
      }
    } else {
      setDraft({ light: nextLight, dark: nextDark });
    }
  };

  const handleSelectPreset = (lightStartTime: string, darkStartTime: string, label: string) => {
    setDraft(null);
    setThemeSchedule({ lightStartTime, darkStartTime }, true);
    onShowToast?.(
      `Đã bật lịch "${label}" (${lightStartTime} Sáng – ${darkStartTime} Tối)`
    );
  };

  const handleResetDefault = () => {
    setDraft(null);
    setThemeSchedule(DEFAULT_THEME_SCHEDULE, isScheduleActive);
    onShowToast?.('Đã đặt lại lịch trình mặc định (06:00 Sáng – 18:00 Tối)');
  };

  // Compute 24-hour visual timeline segments
  const lightMin = parseTimeToMinutes(effectiveSchedule.lightStartTime) ?? 360;
  const darkMin = parseTimeToMinutes(effectiveSchedule.darkStartTime) ?? 1080;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowPercent = (nowMin / 1440) * 100;

  const segments: { startPct: number; widthPct: number; mode: 'light' | 'dark' }[] =
    [];
  if (lightMin < darkMin) {
    if (lightMin > 0) {
      segments.push({
        startPct: 0,
        widthPct: (lightMin / 1440) * 100,
        mode: 'dark',
      });
    }
    segments.push({
      startPct: (lightMin / 1440) * 100,
      widthPct: ((darkMin - lightMin) / 1440) * 100,
      mode: 'light',
    });
    if (darkMin < 1440) {
      segments.push({
        startPct: (darkMin / 1440) * 100,
        widthPct: ((1440 - darkMin) / 1440) * 100,
        mode: 'dark',
      });
    }
  } else {
    // Overnight light schedule (e.g., light 20:00 -> dark 07:00)
    if (darkMin > 0) {
      segments.push({
        startPct: 0,
        widthPct: (darkMin / 1440) * 100,
        mode: 'light',
      });
    }
    segments.push({
      startPct: (darkMin / 1440) * 100,
      widthPct: ((lightMin - darkMin) / 1440) * 100,
      mode: 'dark',
    });
    if (lightMin < 1440) {
      segments.push({
        startPct: (lightMin / 1440) * 100,
        widthPct: ((1440 - lightMin) / 1440) * 100,
        mode: 'light',
      });
    }
  }

  const isDefaultSchedule =
    lightInput === DEFAULT_THEME_SCHEDULE.lightStartTime &&
    darkInput === DEFAULT_THEME_SCHEDULE.darkStartTime;

  return (
    <div className="p-6 sm:p-7 rounded-3xl bg-slate-900 border border-slate-800 space-y-6">
      {/* Header + Master Switch */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-white">
                Lịch Trình Tự Động Đổi Giao Diện
              </h3>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  isScheduleActive
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {isScheduleActive ? 'Đang bật' : 'Đang tắt'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
              Thiết lập khung giờ tự động chuyển sang Giao diện Sáng vào ban ngày và Giao diện Tối vào buổi tối để bảo vệ mắt khi học lâu.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleSchedule}
          aria-label="Bật hoặc tắt tự động chuyển giao diện theo lịch trình"
          aria-pressed={isScheduleActive}
          className={`w-12 h-6 rounded-full transition-colors relative shrink-0 p-0.5 ${
            isScheduleActive ? 'bg-indigo-600' : 'bg-slate-700'
          }`}
        >
          <div
            className={`w-5 h-5 rounded-full bg-white transition-transform ${
              isScheduleActive ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Quick Presets */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Khung Giờ Gợi Ý Nhanh
          </span>
          {!isDefaultSchedule && (
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-indigo-400 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Đặt lại mặc định</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {THEME_SCHEDULE_PRESETS.map((preset) => {
            const isMatched =
              lightInput === preset.lightStartTime &&
              darkInput === preset.darkStartTime;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  handleSelectPreset(
                    preset.lightStartTime,
                    preset.darkStartTime,
                    preset.label
                  )
                }
                className={`p-3 rounded-2xl border text-left transition-all space-y-1 ${
                  isMatched && isScheduleActive
                    ? 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/25'
                    : isMatched
                    ? 'border-indigo-500/60 bg-slate-950'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-white">
                    {preset.label}
                  </span>
                  {isMatched && (
                    <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Time Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="theme-light-start-time"
              className="flex items-center gap-2 text-xs font-bold text-white"
            >
              <span className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                <Sun className="w-4 h-4" />
              </span>
              <span>Giờ bật Giao diện Sáng</span>
            </label>
            <span className="text-[11px] font-mono text-slate-400">
              Light Mode
            </span>
          </div>
          <input
            id="theme-light-start-time"
            type="time"
            value={lightInput}
            onChange={(e) => handleTimeChange('light', e.target.value)}
            className="w-full rounded-xl bg-slate-900 border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono font-semibold text-white focus:outline-none focus:border-indigo-500"
          />
          <p className="text-[11px] text-slate-400">
            Áp dụng từ <strong className="text-slate-200">{lightInput || '--:--'}</strong> đến trước{' '}
            <strong className="text-slate-200">{darkInput || '--:--'}</strong>.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="theme-dark-start-time"
              className="flex items-center gap-2 text-xs font-bold text-white"
            >
              <span className="w-7 h-7 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
                <Moon className="w-4 h-4" />
              </span>
              <span>Giờ bật Giao diện Tối</span>
            </label>
            <span className="text-[11px] font-mono text-slate-400">
              Dark Mode
            </span>
          </div>
          <input
            id="theme-dark-start-time"
            type="time"
            value={darkInput}
            onChange={(e) => handleTimeChange('dark', e.target.value)}
            className="w-full rounded-xl bg-slate-900 border border-slate-700/80 px-3.5 py-2.5 text-sm font-mono font-semibold text-white focus:outline-none focus:border-indigo-500"
          />
          <p className="text-[11px] text-slate-400">
            Áp dụng từ <strong className="text-slate-200">{darkInput || '--:--'}</strong> đến trước{' '}
            <strong className="text-slate-200">{lightInput || '--:--'}</strong>.
          </p>
        </div>
      </div>

      {/* Validation Error if both times are identical */}
      {hasSameTimeError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            Giờ bật Giao diện Sáng và Giao diện Tối không được trùng nhau. Vui lòng chọn hai mốc thời gian khác nhau.
          </span>
        </div>
      )}

      {/* 24-Hour Visual Timeline Bar */}
      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-semibold text-slate-300">
            Mô phỏng chu kỳ 24 giờ
          </span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: '#f59e0b' }}
              />
              <span>Sáng ({effectiveSchedule.lightStartTime})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: '#4f46e5' }}
              />
              <span>Tối ({effectiveSchedule.darkStartTime})</span>
            </span>
          </div>
        </div>

        <div className="relative h-3.5 w-full rounded-full overflow-hidden border border-slate-800">
          {segments.map((seg, idx) => (
            <div
              key={idx}
              className="absolute top-0 bottom-0"
              style={{
                left: `${seg.startPct}%`,
                width: `${seg.widthPct}%`,
                backgroundColor: seg.mode === 'light' ? '#f59e0b' : '#4f46e5',
                opacity: seg.mode === 'light' ? 0.85 : 0.9,
              }}
            />
          ))}
          {/* Current time indicator */}
          <div
            title={`Thời gian hiện tại: ${now.toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            })}`}
            className="absolute top-0 bottom-0 w-1 -translate-x-1/2 rounded-full shadow"
            style={{
              left: `${nowPercent}%`,
              backgroundColor: '#ffffff',
              boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.7)',
            }}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
          <span>24:00</span>
        </div>
      </div>

      {/* Live Status & CTA */}
      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-400">
          <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5 sm:mt-0" />
          {isScheduleActive ? (
            <span>
              Theo lịch trình, hiện tại là{' '}
              <strong className="text-indigo-300">
                {scheduledResolved === 'dark' ? 'Chế độ Tối' : 'Chế độ Sáng'}
              </strong>
              . Sẽ tự động chuyển sang{' '}
              <strong className="text-white">
                {nextTransition.nextTheme === 'dark'
                  ? 'Chế độ Tối'
                  : 'Chế độ Sáng'}
              </strong>{' '}
              lúc <strong className="text-indigo-300">{nextTransition.time}</strong>{' '}
              (còn {formatDurationUntil(nextTransition.msUntil)}).
            </span>
          ) : (
            <span>
              Lịch đã lưu:{' '}
              <strong className="text-slate-200">
                Sáng {effectiveSchedule.lightStartTime} • Tối{' '}
                {effectiveSchedule.darkStartTime}
              </strong>
              . Bật lịch trình để hệ thống tự động chuyển đổi theo giờ.
            </span>
          )}
        </div>

        {!isScheduleActive && (
          <button
            type="button"
            disabled={!isDraftValid}
            onClick={handleToggleSchedule}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors shrink-0"
          >
            Áp dụng lịch trình ngay
          </button>
        )}
      </div>
    </div>
  );
}
