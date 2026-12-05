'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  Trash2,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Power,
  GripHorizontal,
  CheckCircle2,
  Clock,
  History,
  X,
} from 'lucide-react';
import { useFocusTimer } from '@/contexts/FocusTimerContext';
import { useTheme } from '@/contexts/ThemeContext';
import { FocusTimesUpOverlay } from './FocusTimesUpOverlay';
import {
  FOCUS_DURATION_PRESETS,
  FOCUS_TIMER_POS_STORAGE_KEY,
  MAX_FOCUS_DURATION_MINUTES,
  MIN_FOCUS_DURATION_MINUTES,
  formatCountdown,
  formatFocusDurationSummary,
  getCountdownThemeColors,
} from '@/lib/focus-timer';

const EDGE_PADDING = 10;
const DRAG_THRESHOLD_PX = 5;
const COLLAPSED_STORAGE_KEY = 'toeic_focus_timer_collapsed_v1';

interface WidgetPos {
  x: number;
  y: number;
}

function clampPos(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportW: number,
  viewportH: number
): WidgetPos {
  const maxX = Math.max(EDGE_PADDING, viewportW - width - EDGE_PADDING);
  const maxY = Math.max(EDGE_PADDING, viewportH - height - EDGE_PADDING);
  return {
    x: Math.round(Math.max(EDGE_PADDING, Math.min(x, maxX))),
    y: Math.round(Math.max(EDGE_PADDING, Math.min(y, maxY))),
  };
}

export function FocusTimerWidget() {
  const { resolvedTheme } = useTheme();
  const {
    state,
    snapshot,
    todayFocusSeconds,
    isLoaded,
    justCompleted,
    showTimesUpOverlay,
    dismissCompleted,
    dismissTimesUpOverlay,
    setEnabled,
    toggleSound,
    togglePlayPause,
    reset,
    setDurationMinutes,
    clearAll,
  } = useFocusTimer();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [customMinutesDraft, setCustomMinutesDraft] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [pos, setPos] = useState<WidgetPos | null>(null);
  const [isPointerDown, setIsPointerDown] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    hasMoved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const latestPosRef = useRef<WidgetPos | null>(null);

  useEffect(() => {
    latestPosRef.current = pos;
  }, [pos]);

  // Restore saved collapsed state & position
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      try {
        const savedCollapsed = localStorage.getItem(COLLAPSED_STORAGE_KEY);
        if (savedCollapsed === 'true') {
          setIsCollapsed(true);
        }
        const rawPos = localStorage.getItem(FOCUS_TIMER_POS_STORAGE_KEY);
        if (rawPos) {
          const parsed = JSON.parse(rawPos);
          if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
            setPos(
              clampPos(
                parsed.x,
                parsed.y,
                320,
                64,
                window.innerWidth,
                window.innerHeight
              )
            );
          }
        }
      } catch {}
    });

    const handleResize = () => {
      setPos((prev) => {
        if (!prev) return prev;
        const rect = containerRef.current?.getBoundingClientRect();
        const w = rect?.width || 320;
        const h = rect?.height || 64;
        return clampPos(prev.x, prev.y, w, h, window.innerWidth, window.innerHeight);
      });
    };

    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Re-clamp when switching between collapsed/expanded so expanded card never overflows bottom/right edge
  useEffect(() => {
    if (!state.enabled) return;
    const rafId = requestAnimationFrame(() => {
      setPos((prev) => {
        if (!prev) return prev;
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return prev;
        const clamped = clampPos(
          prev.x,
          prev.y,
          rect.width,
          rect.height,
          window.innerWidth,
          window.innerHeight
        );
        if (clamped.x === prev.x && clamped.y === prev.y) return prev;
        return clamped;
      });
    });
    return () => cancelAnimationFrame(rafId);
  }, [isCollapsed, showHistory, state.enabled]);

  // Dragging listeners
  useEffect(() => {
    if (!isPointerDown) return;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;

      if (!drag.hasMoved) {
        if (Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) return;
        drag.hasMoved = true;
        suppressClickRef.current = true;
        setIsDragging(true);
      }

      const nextPos = clampPos(
        drag.originX + dx,
        drag.originY + dy,
        drag.width,
        drag.height,
        window.innerWidth,
        window.innerHeight
      );
      latestPosRef.current = nextPos;
      setPos(nextPos);
    };

    const handlePointerUp = () => {
      const moved = dragRef.current?.hasMoved;
      if (moved && latestPosRef.current) {
        try {
          localStorage.setItem(
            FOCUS_TIMER_POS_STORAGE_KEY,
            JSON.stringify(latestPosRef.current)
          );
        } catch {}
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      } else {
        suppressClickRef.current = false;
      }

      dragRef.current = null;
      setIsPointerDown(false);
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isPointerDown]);

  const handleDragStart = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, a')) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      hasMoved: false,
    };
    suppressClickRef.current = false;
    setIsPointerDown(true);
  };

  const toggleCollapsed = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const customMinutes = customMinutesDraft ?? String(state.durationMinutes);

  const handleApplyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customMinutes, 10);
    if (Number.isNaN(parsed)) {
      setCustomMinutesDraft(null);
      return;
    }
    const clamped = Math.max(
      MIN_FOCUS_DURATION_MINUTES,
      Math.min(MAX_FOCUS_DURATION_MINUTES, parsed)
    );
    setCustomMinutesDraft(null);
    setDurationMinutes(clamped);
  };

  const handleConfirmClearAll = () => {
    clearAll();
    setConfirmClearAll(false);
    setShowHistory(false);
  };

  const statusMeta = useMemo(() => {
    if (state.status === 'running') {
      return {
        label: 'Đang tập trung',
        dotClass: 'bg-emerald-400 animate-pulse',
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      };
    }
    if (state.status === 'paused') {
      return {
        label: 'Tạm dừng',
        dotClass: 'bg-amber-400',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      };
    }
    if (state.status === 'completed') {
      return {
        label: 'Hoàn thành',
        dotClass: 'bg-indigo-400',
        badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/35',
      };
    }
    return {
      label: 'Sẵn sàng',
      dotClass: 'bg-slate-400',
      badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
    };
  }, [state.status]);

  // Default OFF: do not render widget when disabled or not yet hydrated
  if (!isLoaded || !state.enabled) {
    return null;
  }

  const countdownDisplay = formatCountdown(snapshot.remainingSeconds);
  const urgencyColors = getCountdownThemeColors(
    snapshot.remainingSeconds,
    state.status,
    resolvedTheme
  );
  const totalSummary = formatFocusDurationSummary(snapshot.liveTotalFocusSeconds);
  const totalClock = formatCountdown(snapshot.liveTotalFocusSeconds);
  const todaySummary = formatFocusDurationSummary(todayFocusSeconds);
  const hasAnyStats =
    snapshot.liveTotalFocusSeconds > 0 ||
    state.completedSessions > 0 ||
    state.sessions.length > 0;

  return (
    <>
      <FocusTimesUpOverlay
        visible={showTimesUpOverlay}
        durationMinutes={state.durationMinutes}
        onDismiss={dismissTimesUpOverlay}
      />
      <div
        ref={containerRef}
      data-focus-timer="true"
      style={
        pos
          ? {
              left: `${pos.x}px`,
              top: `${pos.y}px`,
            }
          : undefined
      }
      className={`fixed ${
        pos ? '' : 'top-20 right-3 sm:right-6'
      } z-[45] select-none ${isDragging ? 'opacity-95 scale-[1.01]' : ''}`}
    >
      {isCollapsed ? (
        /* Compact Floating Pill */
        <div
          onPointerDown={handleDragStart}
          style={{
            touchAction: 'none',
            ...(urgencyColors
              ? {
                  backgroundColor:
                    resolvedTheme === 'light' ? urgencyColors.surfaceBg : 'rgba(15, 23, 42, 0.96)',
                  borderColor: urgencyColors.borderColor,
                }
              : {}),
          }}
          className={`flex items-center gap-2 px-3 py-2 rounded-2xl border shadow-2xl backdrop-blur-xl transition-colors duration-300 ${
            urgencyColors ? '' : 'bg-slate-900/95 border-slate-800'
          } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        >
          <span
            style={urgencyColors ? { backgroundColor: urgencyColors.dotColor } : undefined}
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              urgencyColors
                ? state.status === 'running'
                  ? 'animate-pulse'
                  : ''
                : statusMeta.dotClass
            }`}
          />
          <button
            type="button"
            onClick={toggleCollapsed}
            style={urgencyColors ? { color: urgencyColors.textColor } : undefined}
            className={`font-mono text-sm font-black tabular-nums tracking-tight transition-colors duration-300 ${
              urgencyColors ? '' : 'text-white hover:text-indigo-400'
            }`}
            title="Mở bảng điều khiển đồng hồ tập trung"
          >
            {countdownDisplay}
          </button>

          <div className="h-4 w-px bg-slate-800 mx-0.5" />

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={state.status === 'running' ? 'Tạm dừng' : 'Bắt đầu'}
            title={state.status === 'running' ? 'Tạm dừng' : 'Bắt đầu / Tiếp tục'}
            className="p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            {state.status === 'running' ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={reset}
            aria-label="Tạo mới từ đầu"
            title="Tạo mới từ đầu (Đặt lại bộ đếm)"
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Mở rộng đồng hồ tập trung"
            title="Mở rộng & cài đặt thời gian"
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setEnabled(false)}
            aria-label="Tắt nhanh đồng hồ tập trung"
            title="Tắt nhanh tính năng"
            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        /* Expanded Focus Timer Card */
        <div className="w-[min(21rem,calc(100vw-1.5rem))] rounded-3xl bg-slate-900/98 border border-slate-800 shadow-2xl backdrop-blur-xl overflow-hidden">
          {/* Drag Handle Header */}
          <div
            onPointerDown={handleDragStart}
            style={{ touchAction: 'none' }}
            className={`flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800/80 bg-slate-950/60 ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <GripHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
              <Timer className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="text-xs font-bold text-white truncate">
                Đồng hồ tập trung
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={state.soundEnabled ? 'Tắt chuông báo' : 'Bật chuông báo'}
                title={state.soundEnabled ? 'Đang bật âm báo khi hết giờ' : 'Đang tắt âm báo'}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                {state.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Thu gọn"
                title="Thu gọn thành thanh nhỏ"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setEnabled(false)}
                aria-label="Tắt nhanh đồng hồ tập trung"
                title="Tắt nhanh đồng hồ tập trung"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
              >
                <Power className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-4">
            {/* Completion Alert Banner */}
            {(justCompleted || state.status === 'completed') && (
              <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Hoàn thành phiên {state.durationMinutes} phút!</span>
                </div>
                {justCompleted && (
                  <button
                    type="button"
                    onClick={dismissCompleted}
                    className="text-emerald-300 hover:text-white p-0.5"
                    aria-label="Đóng thông báo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Main Countdown Display */}
            <div
              style={
                urgencyColors
                  ? {
                      backgroundColor: urgencyColors.surfaceBg,
                      borderColor: urgencyColors.borderColor,
                    }
                  : undefined
              }
              className={`p-4 rounded-2xl border text-center space-y-3 transition-colors duration-300 ${
                urgencyColors ? '' : 'bg-slate-950 border-slate-800/90'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span
                  style={
                    urgencyColors
                      ? {
                          backgroundColor: urgencyColors.badgeBg,
                          borderColor: urgencyColors.borderColor,
                          color: urgencyColors.badgeText,
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-semibold transition-colors duration-300 ${
                    urgencyColors ? '' : statusMeta.badgeClass
                  }`}
                >
                  <span
                    style={urgencyColors ? { backgroundColor: urgencyColors.dotColor } : undefined}
                    className={`w-2 h-2 rounded-full ${
                      urgencyColors
                        ? state.status === 'running'
                          ? 'animate-pulse'
                          : ''
                        : statusMeta.dotClass
                    }`}
                  />
                  <span>
                    {urgencyColors ? `${statusMeta.label} • ${urgencyColors.label}` : statusMeta.label}
                  </span>
                </span>
                <span className="text-slate-400 font-medium">
                  Mục tiêu: {state.durationMinutes} phút
                </span>
              </div>

              <div
                style={urgencyColors ? { color: urgencyColors.textColor } : undefined}
                className={`font-mono text-4xl font-black tracking-tight tabular-nums py-1 transition-colors duration-300 ${
                  urgencyColors
                    ? urgencyColors.stage === 'stage-10' && state.status === 'running'
                      ? 'animate-pulse'
                      : ''
                    : 'text-white'
                }`}
              >
                {countdownDisplay}
              </div>

              {/* Progress bar */}
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    urgencyColors ? '' : 'bg-indigo-500'
                  }`}
                  style={{
                    width: `${snapshot.progressPercent}%`,
                    ...(urgencyColors ? { backgroundColor: urgencyColors.progressColor } : {}),
                  }}
                />
              </div>

              {/* Primary Controls */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all active:scale-[0.98]"
                >
                  {state.status === 'running' ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Tạm dừng</span>
                    </>
                  ) : state.status === 'paused' ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Tiếp tục</span>
                    </>
                  ) : state.status === 'completed' ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Phiên mới</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Bắt đầu</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={reset}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-all active:scale-[0.98]"
                  title="Đặt lại đồng hồ về thời gian đã thiết lập"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tạo mới từ đầu</span>
                </button>
              </div>
            </div>

            {/* Duration Presets & Custom Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>Thiết lập thời gian (phút)</span>
                <span className="text-[10px] text-slate-500">
                  {MIN_FOCUS_DURATION_MINUTES}–{MAX_FOCUS_DURATION_MINUTES} phút
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {FOCUS_DURATION_PRESETS.map((preset) => {
                  const active = state.durationMinutes === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setCustomMinutesDraft(null);
                        setDurationMinutes(preset);
                      }}
                      className={`py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {preset}p
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleApplyCustomMinutes} className="flex items-center gap-2">
                <input
                  type="number"
                  min={MIN_FOCUS_DURATION_MINUTES}
                  max={MAX_FOCUS_DURATION_MINUTES}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutesDraft(e.target.value)}
                  aria-label="Số phút tùy chỉnh"
                  className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-semibold focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors shrink-0"
                >
                  Đặt giờ
                </button>
              </form>
            </div>

            {/* Total Focus Time & Clear All */}
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800/90 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Tổng thời gian tập trung</span>
                </div>

                {state.sessions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHistory((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300"
                  >
                    <History className="w-3 h-3" />
                    <span>{showHistory ? 'Ẩn lịch sử' : `${state.sessions.length} phiên`}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80">
                  <div className="text-[10px] text-slate-400 font-medium">Tổng tích lũy</div>
                  <div className="text-sm font-black text-white mt-0.5 tabular-nums">
                    {totalSummary}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                    {totalClock}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800/80">
                  <div className="text-[10px] text-slate-400 font-medium">Hôm nay</div>
                  <div className="text-sm font-black text-indigo-400 mt-0.5 tabular-nums">
                    {todaySummary}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {state.completedSessions} phiên hoàn tất
                  </div>
                </div>
              </div>

              {showHistory && state.sessions.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 pt-1 border-t border-slate-800/80 pr-1">
                  {state.sessions.slice(0, 15).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between text-[11px] py-1 px-2 rounded-lg bg-slate-900/70 border border-slate-800/60"
                    >
                      <span className="font-semibold text-slate-200 tabular-nums">
                        {formatFocusDurationSummary(s.durationSeconds)}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          s.completed ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {s.completed ? 'Hoàn thành' : 'Dừng sớm'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Clear All Controls */}
              {hasAnyStats && (
                <div className="pt-1 border-t border-slate-800/80">
                  {confirmClearAll ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-rose-300 font-semibold">
                        Xoá hết tổng thời gian?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(false)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300"
                        >
                          Huỷ
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmClearAll}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-bold text-white"
                        >
                          Xác nhận xoá
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xoá toàn bộ thời gian đã lưu</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
