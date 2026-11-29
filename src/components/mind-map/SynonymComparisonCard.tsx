'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Brain,
  Clock,
  Sparkles,
  MessageSquareText,
  RefreshCw,
  Loader2,
  Maximize2,
  X,
  AlertCircle,
} from 'lucide-react';
import { VocabularyWord } from '@/types/vocabulary';
import { useAuth } from '@/contexts/AuthContext';
import { getGuestId } from '@/lib/ai/guest-id';
import {
  buildLocalSynonymComparison,
  getCachedSynonymComparison,
  saveCachedSynonymComparison,
  SynonymComparisonAxis,
  SynonymComparisonData,
} from '@/lib/mind-map/synonymComparison';

interface SynonymComparisonCardProps {
  mainWord: string;
  synonymWord: string;
  mainWordObj?: VocabularyWord;
  synonymWordObj?: VocabularyWord;
  mainConceptFallback?: string;
  synonymNoteFallback?: string;
}

type AxisKey =
  | 'basicDefinition'
  | 'nativeMindset'
  | 'spatialTemporal'
  | 'nuance'
  | 'usageContext';

interface AxisConfig {
  key: AxisKey;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  bgClass: string;
}

const COMPARISON_AXES: AxisConfig[] = [
  {
    key: 'basicDefinition',
    title: 'Định nghĩa cơ bản',
    icon: BookOpen,
    accentClass: 'text-indigo-400',
    bgClass: 'border-indigo-500/20 bg-indigo-500/5',
  },
  {
    key: 'nativeMindset',
    title: 'Tư duy người bản xứ',
    icon: Brain,
    accentClass: 'text-purple-400',
    bgClass: 'border-purple-500/20 bg-purple-500/5',
  },
  {
    key: 'spatialTemporal',
    title: 'Không gian & Thời gian',
    icon: Clock,
    accentClass: 'text-cyan-400',
    bgClass: 'border-cyan-500/20 bg-cyan-500/5',
  },
  {
    key: 'nuance',
    title: 'Sắc thái',
    icon: Sparkles,
    accentClass: 'text-amber-400',
    bgClass: 'border-amber-500/20 bg-amber-500/5',
  },
  {
    key: 'usageContext',
    title: 'Ngữ cảnh được dùng',
    icon: MessageSquareText,
    accentClass: 'text-emerald-400',
    bgClass: 'border-emerald-500/20 bg-emerald-500/5',
  },
];

function getProviderLabel(provider?: SynonymComparisonData['provider']): string | null {
  switch (provider) {
    case 'gemini':
      return 'Gemini AI';
    case 'cloudflare':
      return 'Cloudflare AI';
    case 'vocabulary-data':
      return 'Kho từ vựng';
    case 'fallback':
      return 'Từ điển cục bộ';
    default:
      return null;
  }
}

function AxisComparisonRows({
  axis,
  mainWord,
  synonymWord,
  sideBySide = false,
}: {
  axis: SynonymComparisonAxis;
  mainWord: string;
  synonymWord: string;
  sideBySide?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className={sideBySide ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5' : 'space-y-1.5'}>
        <div className="rounded-lg bg-slate-900/80 border border-indigo-500/20 px-2.5 py-2 space-y-0.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
            Từ chính: {mainWord}
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{axis.main}</p>
        </div>

        <div className="rounded-lg bg-slate-900/80 border border-emerald-500/20 px-2.5 py-2 space-y-0.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            Đồng nghĩa: {synonymWord}
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{axis.synonym}</p>
        </div>
      </div>

      {axis.difference && (
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-2.5 py-1.5 text-[11px] text-amber-200/90 leading-relaxed">
          <span className="font-bold text-amber-400">Điểm khác biệt: </span>
          {axis.difference}
        </div>
      )}
    </div>
  );
}

export function SynonymComparisonCard({
  mainWord,
  synonymWord,
  mainWordObj,
  synonymWordObj,
  mainConceptFallback,
  synonymNoteFallback,
}: SynonymComparisonCardProps) {
  const { user } = useAuth();
  const mainWordId = mainWordObj?.id;
  const synonymWordId = synonymWordObj?.id;

  const localBaseline = useMemo(
    () =>
      buildLocalSynonymComparison({
        mainWordText: mainWord,
        synonymWordText: synonymWord,
        mainWordObj,
        synonymWordObj,
        mainConceptFallback,
        synonymNoteFallback,
      }),
    [
      mainWord,
      synonymWord,
      mainWordObj,
      synonymWordObj,
      mainConceptFallback,
      synonymNoteFallback,
    ]
  );

  const [remoteComparison, setRemoteComparison] = useState<SynonymComparisonData | null>(() =>
    getCachedSynonymComparison(mainWord, synonymWord)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !getCachedSynonymComparison(mainWord, synonymWord)
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [isExpandedModal, setIsExpandedModal] = useState(false);

  const comparison = remoteComparison ?? localBaseline;

  const requestComparison = useCallback(
    async (signal?: AbortSignal) => {
      const guestId = !user ? getGuestId() : undefined;
      const res = await fetch('/api/mind-map/compare-synonym', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {}),
          ...(user?.email ? { 'x-user-email': user.email } : {}),
          ...(guestId ? { 'x-guest-id': guestId } : {}),
        },
        body: JSON.stringify({
          mainWord,
          synonymWord,
          mainWordId,
          synonymWordId,
          mainContext: mainConceptFallback,
          synonymNote: synonymNoteFallback,
          userId: user?.id,
          userEmail: user?.email,
          guestId,
        }),
        signal,
      });

      const payload = await res.json();
      if (!res.ok || !payload.comparison) {
        throw new Error(payload.error || 'Không thể tải phân tích so sánh.');
      }

      const nextComparison = payload.comparison as SynonymComparisonData;
      if (nextComparison.provider === 'gemini' || nextComparison.provider === 'cloudflare') {
        saveCachedSynonymComparison(nextComparison);
      }

      return {
        comparison: nextComparison,
        fallbackNotice:
          payload.isFallback && payload.fallbackReason
            ? (payload.fallbackReason as string)
            : null,
      };
    },
    [
      mainWord,
      synonymWord,
      mainWordId,
      synonymWordId,
      mainConceptFallback,
      synonymNoteFallback,
      user,
    ]
  );

  const handleRefreshComparison = useCallback(async () => {
    setIsLoading(true);
    setNotice(null);
    try {
      const result = await requestComparison();
      setRemoteComparison(result.comparison);
      setNotice(result.fallbackNotice);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Đang hiển thị đối chiếu từ dữ liệu cục bộ.';
      setNotice(msg);
    } finally {
      setIsLoading(false);
    }
  }, [requestComparison]);

  useEffect(() => {
    const cached = getCachedSynonymComparison(mainWord, synonymWord);
    if (cached) return;

    const controller = new AbortController();
    void requestComparison(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRemoteComparison(result.comparison);
        setNotice(result.fallbackNotice);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error ? err.message : 'Đang hiển thị đối chiếu từ dữ liệu cục bộ.';
        setNotice(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [mainWord, synonymWord, requestComparison]);

  useEffect(() => {
    if (!isExpandedModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpandedModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpandedModal]);

  const providerLabel = getProviderLabel(comparison.provider);

  const renderAxes = (sideBySide: boolean) => (
    <div className="space-y-2.5">
      {COMPARISON_AXES.map(({ key, title, icon: Icon, accentClass, bgClass }) => (
        <div key={key} className={`p-3 rounded-xl border space-y-2 ${bgClass}`}>
          <div className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${accentClass}`}>
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{title}</span>
          </div>
          <AxisComparisonRows
            axis={comparison[key]}
            mainWord={comparison.mainWord}
            synonymWord={comparison.synonymWord}
            sideBySide={sideBySide}
          />
        </div>
      ))}
    </div>
  );

  return (
    <>
      <section className="p-3.5 rounded-xl bg-slate-950/80 border border-emerald-500/25 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span>So sánh với từ chính</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 font-bold">
                {mainWord}
              </span>
              <span className="text-slate-500 text-[10px] font-bold uppercase">vs</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 font-bold">
                {synonymWord}
              </span>
              {providerLabel && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  {providerLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void handleRefreshComparison()}
              disabled={isLoading}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-50 transition-colors"
              title="Phân tích so sánh lại bằng AI"
              aria-label="Phân tích so sánh lại bằng AI"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsExpandedModal(true)}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors"
              title="Mở bảng so sánh đầy đủ"
              aria-label="Mở bảng so sánh đầy đủ"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Loading indicator */}
        {isLoading && (
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-[11px] text-indigo-200">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-indigo-400" />
            <span>Đang phân tích chuyên sâu 5 khía cạnh với từ chính...</span>
          </div>
        )}

        {/* Fallback notice */}
        {notice && !isLoading && (
          <div className="flex items-start gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
            <span>{notice}</span>
          </div>
        )}

        {/* Key difference summary */}
        <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-200 leading-relaxed">
          <span className="font-bold text-indigo-300">Tóm tắt khác biệt: </span>
          {comparison.keyDifference}
        </div>

        {/* 5 Comparison Axes */}
        {renderAxes(false)}
      </section>

      {/* Expanded Side-by-Side Comparison Modal */}
      {isExpandedModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm"
          onClick={() => setIsExpandedModal(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-950/70 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>Đối chiếu từ đồng nghĩa chi tiết</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-sm font-black">
                    {comparison.mainWord}
                  </span>
                  <span className="text-xs font-bold text-slate-500">VS</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-sm font-black">
                    {comparison.synonymWord}
                  </span>
                  {providerLabel && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                      {providerLabel}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsExpandedModal(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                aria-label="Đóng bảng so sánh"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              <div className="p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-500/30 text-xs sm:text-sm text-slate-100 leading-relaxed">
                <span className="font-bold text-indigo-300">Điểm khác biệt cốt lõi: </span>
                {comparison.keyDifference}
              </div>

              {renderAxes(true)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
