'use client';

import React, { useState } from 'react';
import { Timer, Clock, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useFocusTimer } from '@/contexts/FocusTimerContext';
import {
  FOCUS_DURATION_PRESETS,
  formatCountdown,
  formatFocusDurationSummary,
} from '@/lib/focus-timer';

interface FocusTimerSettingsSectionProps {
  onNotify?: (msg: string) => void;
}

export function FocusTimerSettingsSection({
  onNotify,
}: FocusTimerSettingsSectionProps) {
  const {
    state,
    snapshot,
    todayFocusSeconds,
    isLoaded,
    toggleEnabled,
    toggleSound,
    setDurationMinutes,
    clearAll,
  } = useFocusTimer();

  const [confirmClear, setConfirmClear] = useState(false);

  const isEnabled = isLoaded && state.enabled;

  const handleToggle = () => {
    const next = !isEnabled;
    toggleEnabled();
    onNotify?.(
      next
        ? 'Đã bật Đồng hồ đếm ngược tập trung!'
        : 'Đã tắt Đồng hồ đếm ngược tập trung.'
    );
  };

  const handlePreset = (mins: number) => {
    setDurationMinutes(mins);
    onNotify?.(`Đã đặt thời gian tập trung mặc định: ${mins} phút`);
  };

  const handleClear = () => {
    clearAll();
    setConfirmClear(false);
    onNotify?.('Đã xoá toàn bộ tổng thời gian tập trung.');
  };

  return (
    <div className="p-6 sm:p-7 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
            <Timer className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Đồng Hồ Đếm Ngược Tập Trung (Focus Timer)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Đo khoảng thời gian tập trung học (Pomodoro), hỗ trợ tạm dừng, tạo mới từ đầu và thống kê tổng thời gian. Mặc định là tắt.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          role="switch"
          aria-checked={isEnabled}
          aria-label="Bật tắt đồng hồ đếm ngược tập trung"
          className={`w-12 h-6 rounded-full transition-colors relative shrink-0 p-0.5 ${
            isEnabled ? 'bg-indigo-600' : 'bg-slate-700'
          }`}
        >
          <div
            className={`w-5 h-5 rounded-full bg-white transition-transform ${
              isEnabled ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span>Tổng thời gian tập trung</span>
          </div>
          <div className="text-lg font-black text-white tabular-nums">
            {formatFocusDurationSummary(snapshot.liveTotalFocusSeconds)}
          </div>
          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
            {formatCountdown(snapshot.liveTotalFocusSeconds)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400 font-medium">Hôm nay</div>
          <div className="text-lg font-black text-indigo-400 tabular-nums">
            {formatFocusDurationSummary(todayFocusSeconds)}
          </div>
          <div className="text-[11px] text-slate-500">
            {state.completedSessions} phiên hoàn thành
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
            <span>Âm báo hết giờ</span>
            <button
              type="button"
              onClick={toggleSound}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 hover:border-slate-700"
            >
              {state.soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Đang bật</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  <span>Đang tắt</span>
                </>
              )}
            </button>
          </div>

          {snapshot.liveTotalFocusSeconds > 0 || state.sessions.length > 0 ? (
            confirmClear ? (
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-[11px] font-semibold text-slate-300"
                >
                  Huỷ
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-bold text-white"
                >
                  Xác nhận xoá
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 text-xs font-semibold transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xoá toàn bộ</span>
              </button>
            )
          ) : (
            <span className="text-[11px] text-slate-500">Chưa có dữ liệu tích lũy</span>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-300">
          Thời gian đếm ngược mặc định (hiện tại: {state.durationMinutes} phút)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {FOCUS_DURATION_PRESETS.map((mins) => {
            const active = state.durationMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => handlePreset(mins)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                {mins} phút
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
