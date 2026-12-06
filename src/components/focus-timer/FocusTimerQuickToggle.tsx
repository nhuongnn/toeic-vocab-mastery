'use client';

import React from 'react';
import { Timer } from 'lucide-react';
import { useFocusTimer } from '@/contexts/FocusTimerContext';
import { useTheme } from '@/contexts/ThemeContext';
import { formatCountdown, getCountdownThemeColors } from '@/lib/focus-timer';

interface FocusTimerQuickToggleProps {
  variant?: 'navbar' | 'drawer';
  onAction?: () => void;
}

export function FocusTimerQuickToggle({
  variant = 'navbar',
  onAction,
}: FocusTimerQuickToggleProps) {
  const { resolvedTheme } = useTheme();
  const { state, snapshot, isLoaded, toggleEnabled } = useFocusTimer();

  const isEnabled = isLoaded && state.enabled;
  const isRunning = isEnabled && state.status === 'running';
  const formattedTime = formatCountdown(snapshot.remainingSeconds);
  const urgencyColors = isEnabled
    ? getCountdownThemeColors(snapshot.remainingSeconds, state.status, resolvedTheme)
    : null;

  const handleToggle = () => {
    toggleEnabled();
    if (onAction) onAction();
  };

  if (variant === 'drawer') {
    return (
      <button
        type="button"
        onClick={handleToggle}
        role="switch"
        aria-checked={isEnabled}
        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Timer
            style={urgencyColors ? { color: urgencyColors.textColor } : undefined}
            className={`w-4 h-4 transition-colors duration-300 ${
              urgencyColors ? '' : isEnabled ? 'text-indigo-400' : 'text-slate-400'
            }`}
          />
          <div className="text-left">
            <div className="font-semibold text-slate-200">
              Đồng hồ đếm ngược tập trung
            </div>
            <div
              style={urgencyColors ? { color: urgencyColors.textColor } : undefined}
              className={`text-[11px] transition-colors duration-300 ${
                urgencyColors ? 'font-semibold' : 'text-slate-400'
              }`}
            >
              {isEnabled
                ? isRunning
                  ? `Đang chạy • Còn ${formattedTime}${urgencyColors ? ` (${urgencyColors.label})` : ''}`
                  : `Đang bật • ${formattedTime}`
                : 'Đang tắt (Mặc định)'}
            </div>
          </div>
        </div>
        <span
          className={`w-10 h-5 rounded-full transition-colors p-0.5 flex items-center shrink-0 ${
            isEnabled ? 'bg-indigo-600' : 'bg-slate-700'
          }`}
        >
          <span
            className={`w-4 h-4 rounded-full bg-white transition-transform ${
              isEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={
        isEnabled
          ? 'Tắt nhanh đồng hồ tập trung'
          : 'Bật nhanh đồng hồ tập trung'
      }
      aria-pressed={isEnabled}
      title={
        isEnabled
          ? `Tắt đồng hồ tập trung (${formattedTime})`
          : 'Bật đồng hồ đếm ngược tập trung (Đang tắt)'
      }
      style={
        urgencyColors
          ? {
              color: urgencyColors.textColor,
              backgroundColor: urgencyColors.surfaceBg,
              borderColor: urgencyColors.borderColor,
            }
          : undefined
      }
      className={`relative flex items-center gap-1.5 rounded-xl border transition-all duration-300 shrink-0 ${
        urgencyColors
          ? 'px-2 sm:px-2.5 py-1.5'
          : isEnabled
          ? 'px-2 sm:px-2.5 py-1.5 text-indigo-400 bg-indigo-500/10 border-indigo-500/25 hover:bg-indigo-500/20'
          : 'p-2 text-slate-400 hover:text-white hover:bg-slate-900 border-transparent hover:border-slate-800'
      }`}
    >
      <div className="relative flex items-center justify-center">
        <Timer className="w-4 h-4 shrink-0" />
        {isRunning && (
          <span
            style={urgencyColors ? { backgroundColor: urgencyColors.dotColor } : undefined}
            className={`absolute -top-1 -right-1 w-2 h-2 rounded-full animate-pulse ${
              urgencyColors ? '' : 'bg-emerald-400'
            }`}
          />
        )}
      </div>
      {isEnabled && (
        <span className="hidden sm:inline lg:hidden xl:inline font-mono text-[11px] font-bold tabular-nums">
          {formattedTime}
        </span>
      )}
    </button>
  );
}
