'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Link2,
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
  buildLocalRelatedWordAnalysis,
  getCachedRelatedWordAnalysis,
  saveCachedRelatedWordAnalysis,
  RelatedWordAnalysisData,
} from '@/lib/mind-map/relatedWordAnalysis';
import {
  getInsightProviderLabel,
  InsightAxisKey,
  MIND_MAP_INSIGHT_AXES,
} from './insightUiShared';

interface RelatedWordDetailCardProps {
  mainWord: string;
  relatedWord: string;
  mainWordObj?: VocabularyWord;
  relatedWordObj?: VocabularyWord;
  mainConceptFallback?: string;
  relatedNoteFallback?: string;
}

const RELATED_AXIS_ORDER: InsightAxisKey[] = [
  'basicDefinition',
  'nativeMindset',
  'nuance',
  'spatialTemporal',
  'usageContext',
];

export function RelatedWordDetailCard({
  mainWord,
  relatedWord,
  mainWordObj,
  relatedWordObj,
  mainConceptFallback,
  relatedNoteFallback,
}: RelatedWordDetailCardProps) {
  const { user } = useAuth();
  const mainWordId = mainWordObj?.id;
  const relatedWordId = relatedWordObj?.id;

  const localBaseline = useMemo(
    () =>
      buildLocalRelatedWordAnalysis({
        mainWordText: mainWord,
        relatedWordText: relatedWord,
        mainWordObj,
        relatedWordObj,
        mainConceptFallback,
        relatedNoteFallback,
      }),
    [
      mainWord,
      relatedWord,
      mainWordObj,
      relatedWordObj,
      mainConceptFallback,
      relatedNoteFallback,
    ]
  );

  const [remoteAnalysis, setRemoteAnalysis] = useState<RelatedWordAnalysisData | null>(() =>
    getCachedRelatedWordAnalysis(mainWord, relatedWord)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !getCachedRelatedWordAnalysis(mainWord, relatedWord)
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [isExpandedModal, setIsExpandedModal] = useState(false);

  const analysis = remoteAnalysis ?? localBaseline;

  const requestAnalysis = useCallback(
    async (signal?: AbortSignal) => {
      const guestId = !user ? getGuestId() : undefined;
      const res = await fetch('/api/mind-map/analyze-related', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {}),
          ...(user?.email ? { 'x-user-email': user.email } : {}),
          ...(guestId ? { 'x-guest-id': guestId } : {}),
        },
        body: JSON.stringify({
          mainWord,
          relatedWord,
          mainWordId,
          relatedWordId,
          mainContext: mainConceptFallback,
          relatedNote: relatedNoteFallback,
          userId: user?.id,
          userEmail: user?.email,
          guestId,
        }),
        signal,
      });

      const payload = await res.json();
      if (!res.ok || !payload.analysis) {
        throw new Error(payload.error || 'Không thể tải phân tích từ liên quan.');
      }

      const nextAnalysis = payload.analysis as RelatedWordAnalysisData;
      if (nextAnalysis.provider === 'gemini' || nextAnalysis.provider === 'cloudflare') {
        saveCachedRelatedWordAnalysis(nextAnalysis);
      }

      return {
        analysis: nextAnalysis,
        fallbackNotice:
          payload.isFallback && payload.fallbackReason
            ? (payload.fallbackReason as string)
            : null,
      };
    },
    [
      mainWord,
      relatedWord,
      mainWordId,
      relatedWordId,
      mainConceptFallback,
      relatedNoteFallback,
      user,
    ]
  );

  const handleRefreshAnalysis = useCallback(async () => {
    setIsLoading(true);
    setNotice(null);
    try {
      const result = await requestAnalysis();
      setRemoteAnalysis(result.analysis);
      setNotice(result.fallbackNotice);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Đang hiển thị phân tích từ dữ liệu cục bộ.';
      setNotice(msg);
    } finally {
      setIsLoading(false);
    }
  }, [requestAnalysis]);

  useEffect(() => {
    const cached = getCachedRelatedWordAnalysis(mainWord, relatedWord);
    if (cached) return;

    const controller = new AbortController();
    void requestAnalysis(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRemoteAnalysis(result.analysis);
        setNotice(result.fallbackNotice);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error ? err.message : 'Đang hiển thị phân tích từ dữ liệu cục bộ.';
        setNotice(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [mainWord, relatedWord, requestAnalysis]);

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

  const providerLabel = getInsightProviderLabel(analysis.provider);

  const renderAxes = (gridLayout: boolean) => (
    <div className={gridLayout ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : 'space-y-2.5'}>
      {RELATED_AXIS_ORDER.map((key) => {
        const { title, icon: Icon, accentClass, bgClass } = MIND_MAP_INSIGHT_AXES[key];
        return (
          <div
            key={key}
            className={`p-3 rounded-xl border space-y-1.5 ${bgClass} ${
              gridLayout && key === 'usageContext' ? 'md:col-span-2' : ''
            }`}
          >
            <div
              className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${accentClass}`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{title}</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{analysis[key]}</p>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <section className="p-3.5 rounded-xl bg-slate-950/80 border border-amber-500/25 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>Phân tích từ liên quan</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 font-bold">
                {mainWord}
              </span>
              <span className="text-slate-500 text-[10px] font-bold">↔</span>
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-200 font-bold">
                {relatedWord}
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
              onClick={() => void handleRefreshAnalysis()}
              disabled={isLoading}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-50 transition-colors"
              title="Phân tích lại bằng AI"
              aria-label="Phân tích lại bằng AI"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsExpandedModal(true)}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors"
              title="Mở bảng phân tích đầy đủ"
              aria-label="Mở bảng phân tích đầy đủ"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Loading indicator */}
        {isLoading && (
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-amber-400" />
            <span>Đang phân tích sự liên quan &amp; 5 khía cạnh với từ chính...</span>
          </div>
        )}

        {/* Fallback notice */}
        {notice && !isLoading && (
          <div className="flex items-start gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
            <span>{notice}</span>
          </div>
        )}

        {/* Relationship with main word */}
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>Sự liên quan với từ chính</span>
          </div>
          <p className="text-xs text-slate-100 leading-relaxed">
            {analysis.relationshipToMain}
          </p>
        </div>

        {/* 5 Analysis Axes */}
        {renderAxes(false)}
      </section>

      {/* Expanded Detail Modal */}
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
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Link2 className="w-4 h-4" />
                  <span>Phân tích chi tiết từ liên quan</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-sm font-black">
                    {analysis.mainWord}
                  </span>
                  <span className="text-xs font-bold text-slate-500">↔</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200 text-sm font-black">
                    {analysis.relatedWord}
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
                aria-label="Đóng bảng phân tích"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Sự liên quan với từ chính
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                  {analysis.relationshipToMain}
                </p>
              </div>

              {renderAxes(true)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
