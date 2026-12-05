'use client';

import React, { useId } from 'react';
import { useTheme } from '@/contexts/ThemeContext';

interface FocusTimesUpOverlayProps {
  visible: boolean;
  durationMinutes: number;
  onDismiss: () => void;
}

export function FocusTimesUpOverlay({
  visible,
  durationMinutes,
  onDismiss,
}: FocusTimesUpOverlayProps) {
  const { resolvedTheme } = useTheme();
  const uid = useId().replace(/:/g, '');

  if (!visible) return null;

  const isLight = resolvedTheme === 'light';

  const palette = isLight
    ? {
        surface:
          'radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.98) 0%, rgba(240, 245, 253, 0.95) 100%)',
        border: 'rgba(53, 80, 154, 0.24)',
        shadow:
          '0 24px 60px -14px rgba(53, 80, 154, 0.28), 0 0 38px rgba(53, 80, 154, 0.14)',
        pulseBorder: 'rgba(53, 80, 154, 0.35)',
        trackStroke: 'rgba(53, 80, 154, 0.14)',
        gradStart: '#35509a',
        gradMid: '#2563eb',
        gradEnd: '#0d9488',
        titleColor: '#0f172a',
        subtitleColor: '#35509a',
        sparkleColor: '#0d9488',
      }
    : {
        surface:
          'radial-gradient(circle at 30% 25%, rgba(30, 41, 59, 0.94) 0%, rgba(15, 23, 42, 0.96) 100%)',
        border: 'rgba(129, 140, 248, 0.34)',
        shadow:
          '0 28px 68px -14px rgba(2, 6, 23, 0.85), 0 0 52px rgba(99, 102, 241, 0.32)',
        pulseBorder: 'rgba(129, 140, 248, 0.45)',
        trackStroke: 'rgba(148, 163, 184, 0.18)',
        gradStart: '#38bdf8',
        gradMid: '#818cf8',
        gradEnd: '#c084fc',
        titleColor: '#f8fafc',
        subtitleColor: '#a5b4fc',
        sparkleColor: '#38bdf8',
      };

  const gradId = `focus-timesup-grad-${uid}`;
  const glowId = `focus-timesup-glow-${uid}`;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Time's up - Hoàn thành ${durationMinutes} phút tập trung`}
      className="fixed inset-0 z-[70] flex items-center justify-center pointer-events-none px-4"
    >
      <div className="relative flex items-center justify-center animate-focus-timesup-lifecycle">
        {/* Ambient expanding ripple halo */}
        <div
          aria-hidden="true"
          style={{
            borderColor: palette.pulseBorder,
          }}
          className="absolute w-48 h-48 rounded-full border-2 animate-focus-timesup-pulse-ring"
        />

        {/* Circular frosted-glass emblem */}
        <button
          type="button"
          onClick={onDismiss}
          title="Nhấn để đóng"
          style={{
            background: palette.surface,
            borderColor: palette.border,
            boxShadow: palette.shadow,
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
          }}
          className="pointer-events-auto relative w-44 h-44 sm:w-48 sm:h-48 rounded-full border flex flex-col items-center justify-center gap-2 cursor-pointer focus:outline-none transition-transform active:scale-95"
        >
          {/* 3-second animated outer progress ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 184 184"
            className="absolute inset-0 w-full h-full -rotate-90"
          >
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={palette.gradStart} />
                <stop offset="52%" stopColor={palette.gradMid} />
                <stop offset="100%" stopColor={palette.gradEnd} />
              </linearGradient>
              <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <circle
              cx="92"
              cy="92"
              r="86"
              fill="none"
              stroke={palette.trackStroke}
              strokeWidth="3"
            />
            <circle
              cx="92"
              cy="92"
              r="86"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="540.35"
              className="animate-focus-timesup-sweep"
            />
          </svg>

          {/* Stylized geometric chime / timepiece emblem */}
          <svg
            aria-hidden="true"
            viewBox="0 0 64 64"
            className="w-14 h-14 sm:w-16 sm:h-16 relative z-10 animate-focus-timesup-chime"
          >
            {/* Acoustic chime wave arcs */}
            <path
              d="M12 24C9.5 28 9.5 34 12 38"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M52 24C54.5 28 54.5 34 52 38"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.72"
            />

            {/* Modern geometric bell silhouette */}
            <path
              d="M32 11V14.5M20 30C20 22.8 25.4 17 32 17C38.6 17 44 22.8 44 30V38.5L48.5 43.5C49.2 44.3 48.6 45.5 47.6 45.5H16.4C15.4 45.5 14.8 44.3 15.5 43.5L20 38.5V30Z"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={`url(#${glowId})`}
            />

            {/* Minimalist clock hands inside bell */}
            <path
              d="M32 25.5V32.5L36.5 35"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Clapper dot */}
            <path
              d="M27.5 49.5C28.6 51.6 30.2 52.5 32 52.5C33.8 52.5 35.4 51.6 36.5 49.5"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.6"
              strokeLinecap="round"
            />

            {/* 4-point sparkle accent */}
            <path
              d="M49 12L50.2 15.3L53.5 16.5L50.2 17.7L49 21L47.8 17.7L44.5 16.5L47.8 15.3L49 12Z"
              fill={palette.sparkleColor}
            />
          </svg>

          {/* Clean typographic mark */}
          <div className="relative z-10 flex flex-col items-center gap-0.5 text-center">
            <span
              style={{ color: palette.titleColor }}
              className="text-xs sm:text-sm font-black tracking-[0.22em] uppercase leading-none"
            >
              Time&apos;s up
            </span>
            <span
              style={{ color: palette.subtitleColor }}
              className="text-[11px] font-semibold tracking-wide"
            >
              {durationMinutes} phút
            </span>
          </div>
        </button>
      </div>
    </div>
  );
}
