'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  GitBranch,
  Brain,
  Layers,
  Lightbulb,
  Sparkles,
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
  buildLocalRootFamilyInsight,
  getCachedRootFamilyInsight,
  RootFamilyInsightData,
  saveCachedRootFamilyInsight,
} from '@/lib/mind-map/rootFamilyInsight';
import { getInsightProviderLabel } from './insightUiShared';

interface RootFamilyInsightCardProps {
  rootKey: string;
  rootLabel: string;
  origin: string;
  rootMeaning: string;
  memberWords: VocabularyWord[];
  memberWordLabels: string[];
  onExploreWord?: (word: VocabularyWord) => void;
}

export function RootFamilyInsightCard({
  rootKey,
  rootLabel,
  origin,
  rootMeaning,
  memberWords,
  memberWordLabels,
  onExploreWord,
}: RootFamilyInsightCardProps) {
  const { user } = useAuth();

  const memberWordIds = useMemo(() => memberWords.map((w) => w.id), [memberWords]);
  const memberLookup = useMemo(() => {
    const map = new Map<string, VocabularyWord>();
    for (const w of memberWords) {
      map.set(w.word.trim().toLowerCase(), w);
    }
    return map;
  }, [memberWords]);

  const localBaseline = useMemo(
    () =>
      buildLocalRootFamilyInsight({
        rootKey,
        rootLabel,
        origin,
        rootMeaning,
        memberWords,
        fallbackLabels: memberWordLabels,
      }),
    [rootKey, rootLabel, origin, rootMeaning, memberWords, memberWordLabels]
  );

  const [remoteInsight, setRemoteInsight] = useState<RootFamilyInsightData | null>(() =>
    getCachedRootFamilyInsight(rootKey, origin)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !getCachedRootFamilyInsight(rootKey, origin)
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [isExpandedModal, setIsExpandedModal] = useState(false);

  const insight = remoteInsight ?? localBaseline;

  const requestInsight = useCallback(
    async (signal?: AbortSignal) => {
      const guestId = !user ? getGuestId() : undefined;
      const res = await fetch('/api/mind-map/analyze-root-family', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {}),
          ...(user?.email ? { 'x-user-email': user.email } : {}),
          ...(guestId ? { 'x-guest-id': guestId } : {}),
        },
        body: JSON.stringify({
          rootKey,
          rootLabel,
          origin,
          rootMeaning,
          memberWordIds,
          memberWordLabels,
          userId: user?.id,
          userEmail: user?.email,
          guestId,
        }),
        signal,
      });

      const payload = await res.json();
      if (!res.ok || !payload.insight) {
        throw new Error(payload.error || 'Không thể tải phân tích họ gốc từ.');
      }

      const nextInsight = payload.insight as RootFamilyInsightData;
      if (nextInsight.provider === 'gemini' || nextInsight.provider === 'cloudflare') {
        saveCachedRootFamilyInsight(nextInsight);
      }

      return {
        insight: nextInsight,
        fallbackNotice:
          payload.isFallback && payload.fallbackReason
            ? (payload.fallbackReason as string)
            : null,
      };
    },
    [rootKey, rootLabel, origin, rootMeaning, memberWordIds, memberWordLabels, user]
  );

  const handleRefresh = useCallback(async () => {
    setIsLoading(true);
    setNotice(null);
    try {
      const result = await requestInsight();
      setRemoteInsight(result.insight);
      setNotice(result.fallbackNotice);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Đang hiển thị phân tích từ dữ liệu cục bộ.';
      setNotice(msg);
    } finally {
      setIsLoading(false);
    }
  }, [requestInsight]);

  useEffect(() => {
    const cached = getCachedRootFamilyInsight(rootKey, origin);
    if (cached) return;

    const controller = new AbortController();
    void requestInsight(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRemoteInsight(result.insight);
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
  }, [rootKey, origin, requestInsight]);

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

  const providerLabel = getInsightProviderLabel(insight.provider);

  const renderContent = (gridLayout: boolean) => (
    <div className="space-y-3">
      <div className={gridLayout ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : 'space-y-2.5'}>
        <div className="p-3 rounded-xl border border-purple-500/25 bg-purple-500/10 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-300">
            <Brain className="w-3.5 h-3.5 shrink-0" />
            <span>Tư duy cốt lõi của người bản xứ</span>
          </div>
          <p className="text-xs text-slate-100 leading-relaxed">{insight.coreMentalModel}</p>
        </div>

        <div className="p-3 rounded-xl border border-indigo-500/25 bg-indigo-500/10 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Sắc thái &amp; ngữ cảnh bản xứ</span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{insight.nativeMindset}</p>
        </div>
      </div>

      {/* Core meaning facets */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>Các nét nghĩa cốt lõi</span>
        </div>

        <div className={gridLayout ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5' : 'space-y-2'}>
          {insight.coreFacets.map((facet) => (
            <div
              key={facet.title}
              className="p-3 rounded-xl border border-slate-800 bg-slate-900/80 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-white">{facet.title}</h4>
                {facet.patternHint && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/25 text-orange-200">
                    {facet.patternHint}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{facet.explanation}</p>
              {facet.examples.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {facet.examples.map((ex) => {
                    const matchedWord = memberLookup.get(ex.trim().toLowerCase());
                    if (matchedWord && onExploreWord) {
                      return (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => onExploreWord(matchedWord)}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-800 hover:bg-indigo-600/30 border border-slate-700 hover:border-indigo-500/40 text-indigo-200 transition-colors"
                          title={`Mở Word Explorer cho "${matchedWord.word}"`}
                        >
                          {ex}
                        </button>
                      );
                    }
                    return (
                      <span
                        key={ex}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700/80 text-slate-200"
                      >
                        {ex}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Learning tip */}
      <div className="p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
          <span>Mẹo nhận diện &amp; ghi nhớ nhanh</span>
        </div>
        <p className="text-xs text-slate-100 leading-relaxed">{insight.learningTip}</p>
      </div>
    </div>
  );

  return (
    <>
      <section className="p-3.5 rounded-xl bg-slate-950/80 border border-orange-500/25 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-400">
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span>Tư duy bản xứ &amp; nét nghĩa cốt lõi</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-200 font-bold">
                {rootLabel}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {origin}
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
              onClick={() => void handleRefresh()}
              disabled={isLoading}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-50 transition-colors"
              title="Phân tích lại bằng AI"
              aria-label="Phân tích lại bằng AI"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" />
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
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-orange-500/10 border border-orange-500/20 text-[11px] text-orange-200">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-orange-400" />
            <span>Đang tổng hợp tư duy bản xứ &amp; các nét nghĩa cốt lõi của họ từ...</span>
          </div>
        )}

        {/* Fallback notice */}
        {notice && !isLoading && (
          <div className="flex items-start gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
            <span>{notice}</span>
          </div>
        )}

        {renderContent(false)}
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
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400">
                  <GitBranch className="w-4 h-4" />
                  <span>Phân tích chuyên sâu họ gốc từ</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-200 text-sm font-black">
                    {insight.rootLabel}
                  </span>
                  <span className="text-xs font-semibold text-slate-300">
                    ({insight.origin}: {insight.rootMeaning})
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

            <div className="p-4 sm:p-6 overflow-y-auto">{renderContent(true)}</div>
          </div>
        </div>
      )}
    </>
  );
}
