'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeftRight,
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
  buildLocalWordComparison,
  getCachedWordComparison,
  saveCachedWordComparison,
  WordComparisonAxis,
  WordComparisonData,
  WordComparisonKind,
} from '@/lib/mind-map/wordComparison';
import {
  getInsightProviderLabel,
  InsightAxisKey,
  MIND_MAP_INSIGHT_AXES,
} from './insightUiShared';

export interface WordComparisonCardProps {
  kind: WordComparisonKind;
  mainWord: string;
  targetWord: string;
  mainWordObj?: VocabularyWord;
  targetWordObj?: VocabularyWord;
  mainConceptFallback?: string;
  targetNoteFallback?: string;
}

const COMPARISON_AXIS_ORDER: InsightAxisKey[] = [
  'basicDefinition',
  'nativeMindset',
  'spatialTemporal',
  'nuance',
  'usageContext',
];

interface ComparisonUiTheme {
  endpoint: string;
  cardBorderClass: string;
  headerTextClass: string;
  targetBadgeClass: string;
  targetAxisBorderClass: string;
  targetAxisLabelClass: string;
  targetAxisPrefix: string;
  spinnerClass: string;
  loadingText: string;
  summaryLabel: string;
  differenceLabel: string;
  modalTitle: string;
  modalSummaryLabel: string;
}

const COMPARISON_UI_THEME: Record<WordComparisonKind, ComparisonUiTheme> = {
  synonym: {
    endpoint: '/api/mind-map/compare-synonym',
    cardBorderClass: 'border-emerald-500/25',
    headerTextClass: 'text-emerald-400',
    targetBadgeClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200',
    targetAxisBorderClass: 'border-emerald-500/20',
    targetAxisLabelClass: 'text-emerald-300',
    targetAxisPrefix: 'Đồng nghĩa',
    spinnerClass: 'text-emerald-400',
    loadingText: 'Đang phân tích chuyên sâu 5 khía cạnh với từ chính...',
    summaryLabel: 'Tóm tắt khác biệt',
    differenceLabel: 'Điểm khác biệt',
    modalTitle: 'Đối chiếu từ đồng nghĩa chi tiết',
    modalSummaryLabel: 'Điểm khác biệt cốt lõi',
  },
  antonym: {
    endpoint: '/api/mind-map/compare-antonym',
    cardBorderClass: 'border-red-500/25',
    headerTextClass: 'text-red-400',
    targetBadgeClass: 'bg-red-500/15 border-red-500/30 text-red-200',
    targetAxisBorderClass: 'border-red-500/20',
    targetAxisLabelClass: 'text-red-300',
    targetAxisPrefix: 'Trái nghĩa',
    spinnerClass: 'text-red-400',
    loadingText: 'Đang phân tích chuyên sâu 5 khía cạnh đối lập với từ chính...',
    summaryLabel: 'Tóm tắt đối lập',
    differenceLabel: 'Điểm đối lập',
    modalTitle: 'Đối chiếu từ trái nghĩa chi tiết',
    modalSummaryLabel: 'Điểm đối lập cốt lõi',
  },
};

function coerceComparisonResponse(
  kind: WordComparisonKind,
  raw: Record<string, unknown>,
  fallback: WordComparisonData
): WordComparisonData {
  const coerceAxis = (
    axisRaw: unknown,
    fallbackAxis: WordComparisonAxis
  ): WordComparisonAxis => {
    if (!axisRaw || typeof axisRaw !== 'object') return fallbackAxis;
    const rec = axisRaw as Record<string, unknown>;
    const main = typeof rec.main === 'string' && rec.main.trim() ? rec.main : fallbackAxis.main;
    const targetCandidate = rec.target ?? rec.synonym ?? rec.antonym;
    const target =
      typeof targetCandidate === 'string' && targetCandidate.trim()
        ? targetCandidate
        : fallbackAxis.target;
    const difference =
      typeof rec.difference === 'string' && rec.difference.trim()
        ? rec.difference
        : fallbackAxis.difference;
    return { main, target, ...(difference ? { difference } : {}) };
  };

  const targetCandidate = raw.targetWord ?? raw.synonymWord ?? raw.antonymWord;

  return {
    kind,
    mainWord:
      typeof raw.mainWord === 'string' && raw.mainWord.trim()
        ? raw.mainWord
        : fallback.mainWord,
    targetWord:
      typeof targetCandidate === 'string' && targetCandidate.trim()
        ? targetCandidate
        : fallback.targetWord,
    keyDifference:
      typeof raw.keyDifference === 'string' && raw.keyDifference.trim()
        ? raw.keyDifference
        : fallback.keyDifference,
    basicDefinition: coerceAxis(raw.basicDefinition, fallback.basicDefinition),
    nativeMindset: coerceAxis(raw.nativeMindset, fallback.nativeMindset),
    spatialTemporal: coerceAxis(raw.spatialTemporal, fallback.spatialTemporal),
    nuance: coerceAxis(raw.nuance, fallback.nuance),
    usageContext: coerceAxis(raw.usageContext, fallback.usageContext),
    provider: (raw.provider as WordComparisonData['provider']) ?? fallback.provider,
    ...(typeof raw.model === 'string' ? { model: raw.model } : {}),
    generatedAt:
      typeof raw.generatedAt === 'string' ? raw.generatedAt : new Date().toISOString(),
  };
}

function AxisComparisonRows({
  axis,
  mainWord,
  targetWord,
  theme,
  sideBySide = false,
}: {
  axis: WordComparisonAxis;
  mainWord: string;
  targetWord: string;
  theme: ComparisonUiTheme;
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

        <div className={`rounded-lg bg-slate-900/80 border px-2.5 py-2 space-y-0.5 ${theme.targetAxisBorderClass}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${theme.targetAxisLabelClass}`}>
            {theme.targetAxisPrefix}: {targetWord}
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{axis.target}</p>
        </div>
      </div>

      {axis.difference && (
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-2.5 py-1.5 text-[11px] text-amber-200/90 leading-relaxed">
          <span className="font-bold text-amber-400">{theme.differenceLabel}: </span>
          {axis.difference}
        </div>
      )}
    </div>
  );
}

export function WordComparisonCard({
  kind,
  mainWord,
  targetWord,
  mainWordObj,
  targetWordObj,
  mainConceptFallback,
  targetNoteFallback,
}: WordComparisonCardProps) {
  const { user } = useAuth();
  const mainWordId = mainWordObj?.id;
  const targetWordId = targetWordObj?.id;
  const theme = COMPARISON_UI_THEME[kind];

  const localBaseline = useMemo(
    () =>
      buildLocalWordComparison({
        kind,
        mainWordText: mainWord,
        targetWordText: targetWord,
        mainWordObj,
        targetWordObj,
        mainConceptFallback,
        targetNoteFallback,
      }),
    [
      kind,
      mainWord,
      targetWord,
      mainWordObj,
      targetWordObj,
      mainConceptFallback,
      targetNoteFallback,
    ]
  );

  const [remoteComparison, setRemoteComparison] = useState<WordComparisonData | null>(() =>
    getCachedWordComparison(kind, mainWord, targetWord)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !getCachedWordComparison(kind, mainWord, targetWord)
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [isExpandedModal, setIsExpandedModal] = useState(false);

  const comparison = remoteComparison ?? localBaseline;

  const requestComparison = useCallback(
    async (signal?: AbortSignal) => {
      const guestId = !user ? getGuestId() : undefined;
      const res = await fetch(theme.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {}),
          ...(user?.email ? { 'x-user-email': user.email } : {}),
          ...(guestId ? { 'x-guest-id': guestId } : {}),
        },
        body: JSON.stringify({
          mainWord,
          targetWord,
          mainWordId,
          targetWordId,
          mainContext: mainConceptFallback,
          targetNote: targetNoteFallback,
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

      const nextComparison = coerceComparisonResponse(
        kind,
        payload.comparison as Record<string, unknown>,
        localBaseline
      );
      if (nextComparison.provider === 'gemini' || nextComparison.provider === 'cloudflare') {
        saveCachedWordComparison(nextComparison);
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
      kind,
      theme.endpoint,
      mainWord,
      targetWord,
      mainWordId,
      targetWordId,
      mainConceptFallback,
      targetNoteFallback,
      localBaseline,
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
    const cached = getCachedWordComparison(kind, mainWord, targetWord);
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
  }, [kind, mainWord, targetWord, requestComparison]);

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

  const providerLabel = getInsightProviderLabel(comparison.provider);

  const renderAxes = (sideBySide: boolean) => (
    <div className="space-y-2.5">
      {COMPARISON_AXIS_ORDER.map((key) => {
        const { title, icon: Icon, accentClass, bgClass } = MIND_MAP_INSIGHT_AXES[key];
        return (
          <div key={key} className={`p-3 rounded-xl border space-y-2 ${bgClass}`}>
            <div className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${accentClass}`}>
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{title}</span>
            </div>
            <AxisComparisonRows
              axis={comparison[key]}
              mainWord={comparison.mainWord}
              targetWord={comparison.targetWord}
              theme={theme}
              sideBySide={sideBySide}
            />
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <section className={`p-3.5 rounded-xl bg-slate-950/80 border space-y-3 ${theme.cardBorderClass}`}>
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${theme.headerTextClass}`}>
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span>So sánh với từ chính</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 font-bold">
                {mainWord}
              </span>
              <span className="text-slate-500 text-[10px] font-bold uppercase">vs</span>
              <span className={`px-2 py-0.5 rounded-md border font-bold ${theme.targetBadgeClass}`}>
                {targetWord}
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
                <Loader2 className={`w-3.5 h-3.5 animate-spin ${theme.spinnerClass}`} />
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
            <span>{theme.loadingText}</span>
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
          <span className="font-bold text-indigo-300">{theme.summaryLabel}: </span>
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
                <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${theme.headerTextClass}`}>
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>{theme.modalTitle}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-sm font-black">
                    {comparison.mainWord}
                  </span>
                  <span className="text-xs font-bold text-slate-500">VS</span>
                  <span className={`px-2.5 py-0.5 rounded-lg border text-sm font-black ${theme.targetBadgeClass}`}>
                    {comparison.targetWord}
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
                <span className="font-bold text-indigo-300">{theme.modalSummaryLabel}: </span>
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
