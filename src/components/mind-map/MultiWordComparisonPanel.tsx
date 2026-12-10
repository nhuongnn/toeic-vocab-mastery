'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeftRight,
  RefreshCw,
  Loader2,
  Maximize2,
  X,
  AlertCircle,
  Volume2,
} from 'lucide-react';
import { allVocabularyWords, getWordById } from '@/data/vocabulary';
import { VocabularyWord } from '@/types/vocabulary';
import { NODE_TYPE_LABELS } from '@/lib/mind-map/types';
import { useAuth } from '@/contexts/AuthContext';
import { useSpeech } from '@/hooks/useSpeech';
import { getGuestId } from '@/lib/ai/guest-id';
import { SelectedCompareNodeItem } from '@/hooks/useMindMapSelection';
import {
  buildLocalMultiWordComparison,
  getCachedMultiWordComparison,
  getMultiCompareCacheKey,
  MultiWordCompareEntry,
  MultiWordComparisonAxis,
  MultiWordComparisonData,
  normalizeMultiWordComparisonPayload,
  RawMultiWordComparisonPayload,
  saveCachedMultiWordComparison,
} from '@/lib/mind-map/multiWordComparison';
import {
  COMPARISON_AXIS_ORDER,
  getInsightProviderLabel,
  MIND_MAP_INSIGHT_AXES,
} from './insightUiShared';

interface MultiWordComparisonPanelProps {
  entries: SelectedCompareNodeItem[];
  onRemoveNode: (nodeId: string) => void;
  onClose: () => void;
}

interface SlotStyle {
  badgeClass: string;
  boxBorderClass: string;
  labelClass: string;
}

const SLOT_STYLES: SlotStyle[] = [
  {
    badgeClass: 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200',
    boxBorderClass: 'border-indigo-500/20',
    labelClass: 'text-indigo-300',
  },
  {
    badgeClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200',
    boxBorderClass: 'border-emerald-500/20',
    labelClass: 'text-emerald-300',
  },
  {
    badgeClass: 'bg-sky-500/15 border-sky-500/30 text-sky-200',
    boxBorderClass: 'border-sky-500/20',
    labelClass: 'text-sky-300',
  },
  {
    badgeClass: 'bg-violet-500/15 border-violet-500/30 text-violet-200',
    boxBorderClass: 'border-violet-500/20',
    labelClass: 'text-violet-300',
  },
  {
    badgeClass: 'bg-amber-500/15 border-amber-500/30 text-amber-200',
    boxBorderClass: 'border-amber-500/20',
    labelClass: 'text-amber-300',
  },
  {
    badgeClass: 'bg-rose-500/15 border-rose-500/30 text-rose-200',
    boxBorderClass: 'border-rose-500/20',
    labelClass: 'text-rose-300',
  },
];

function getSlotStyle(index: number): SlotStyle {
  return SLOT_STYLES[index % SLOT_STYLES.length];
}

function resolveWordObject(nodeWordId: string | undefined, wordText: string): VocabularyWord | undefined {
  if (nodeWordId) {
    const byId = getWordById(nodeWordId);
    if (byId) return byId;
  }
  const lower = wordText.trim().toLowerCase();
  return allVocabularyWords.find((w) => w.word.toLowerCase() === lower);
}

function MultiAxisComparisonRows({
  axis,
  entries,
  sideBySide = false,
}: {
  axis: MultiWordComparisonAxis;
  entries: SelectedCompareNodeItem[];
  sideBySide?: boolean;
}) {
  const entryMetaByWord = useMemo(() => {
    const map = new Map<string, SelectedCompareNodeItem>();
    for (const entry of entries) {
      map.set(entry.word.trim().toLowerCase(), entry);
    }
    return map;
  }, [entries]);

  const gridClass = sideBySide
    ? axis.items.length >= 3
      ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5'
      : 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
    : 'space-y-1.5';

  return (
    <div className="space-y-2">
      <div className={gridClass}>
        {axis.items.map((item, idx) => {
          const style = getSlotStyle(idx);
          const metaEntry = entryMetaByWord.get(item.word.trim().toLowerCase());
          const roleLabel = metaEntry
            ? metaEntry.node.type === 'center'
              ? 'Từ chính'
              : NODE_TYPE_LABELS[metaEntry.node.type]
            : `Từ ${idx + 1}`;

          return (
            <div
              key={`${item.word}-${idx}`}
              className={`rounded-lg bg-slate-900/80 border px-2.5 py-2 space-y-0.5 ${style.boxBorderClass}`}
            >
              <div className={`text-[10px] font-bold uppercase tracking-wider ${style.labelClass}`}>
                {roleLabel}: {item.word}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{item.content}</p>
            </div>
          );
        })}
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

export function MultiWordComparisonPanel({
  entries,
  onRemoveNode,
  onClose,
}: MultiWordComparisonPanelProps) {
  const words = useMemo(() => entries.map((e) => e.word), [entries]);
  const cacheKey = useMemo(() => getMultiCompareCacheKey(words), [words]);

  if (entries.length < 2) return null;

  return (
    <MultiWordComparisonPanelContent
      key={cacheKey}
      entries={entries}
      words={words}
      onRemoveNode={onRemoveNode}
      onClose={onClose}
    />
  );
}

function MultiWordComparisonPanelContent({
  entries,
  words,
  onRemoveNode,
  onClose,
}: MultiWordComparisonPanelProps & { words: string[] }) {
  const { user } = useAuth();
  const { speak } = useSpeech();

  const compareEntries: MultiWordCompareEntry[] = useMemo(
    () =>
      entries.map((entry) => ({
        word: entry.word,
        wordId: entry.node.wordId,
        nodeType: entry.node.type,
        note: entry.node.meta?.coreConcept,
        wordObj: resolveWordObject(entry.node.wordId, entry.word),
      })),
    [entries]
  );

  const localBaseline = useMemo(
    () => buildLocalMultiWordComparison(compareEntries),
    [compareEntries]
  );

  const [remoteComparison, setRemoteComparison] = useState<MultiWordComparisonData | null>(
    () => getCachedMultiWordComparison(words)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !getCachedMultiWordComparison(words)
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [isExpandedModal, setIsExpandedModal] = useState(false);

  const comparison = remoteComparison ?? localBaseline;

  const requestComparison = useCallback(
    async (signal?: AbortSignal) => {
      const guestId = !user ? getGuestId() : undefined;
      const res = await fetch('/api/mind-map/compare-multi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user?.id ? { 'x-user-id': user.id } : {}),
          ...(user?.email ? { 'x-user-email': user.email } : {}),
          ...(guestId ? { 'x-guest-id': guestId } : {}),
        },
        body: JSON.stringify({
          words: compareEntries.map((e) => ({
            word: e.word,
            wordId: e.wordId,
            nodeType: e.nodeType,
            note: e.note,
          })),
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

      const nextComparison = normalizeMultiWordComparisonPayload(
        payload.comparison as RawMultiWordComparisonPayload,
        {
          words,
          fallback: localBaseline,
          provider:
            (payload.comparison.provider as MultiWordComparisonData['provider']) ??
            localBaseline.provider ??
            'fallback',
          model:
            typeof payload.comparison.model === 'string'
              ? payload.comparison.model
              : undefined,
        }
      );

      if (nextComparison.provider === 'gemini' || nextComparison.provider === 'cloudflare') {
        saveCachedMultiWordComparison(nextComparison);
      }

      return {
        comparison: nextComparison,
        fallbackNotice:
          payload.isFallback && payload.fallbackReason
            ? (payload.fallbackReason as string)
            : null,
      };
    },
    [compareEntries, words, localBaseline, user]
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
    const cached = getCachedMultiWordComparison(words);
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
  }, [words, requestComparison]);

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
            <MultiAxisComparisonRows
              axis={comparison[key]}
              entries={entries}
              sideBySide={sideBySide}
            />
          </div>
        );
      })}
    </div>
  );

  const renderWordBadges = (large = false) => (
    <div className="flex items-center gap-1.5 flex-wrap text-xs">
      {entries.map((entry, idx) => {
        const style = getSlotStyle(idx);
        return (
          <React.Fragment key={entry.node.id}>
            {idx > 0 && (
              <span className="text-slate-500 text-[10px] font-bold uppercase">vs</span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-md border font-bold ${style.badgeClass} ${
                large ? 'px-2.5 py-0.5 text-sm font-black rounded-lg' : 'px-2 py-0.5'
              }`}
            >
              <span>{entry.word}</span>
              <button
                type="button"
                onClick={() => speak(entry.word)}
                className="p-0.5 rounded hover:bg-slate-800/60 transition-colors"
                title={`Nghe phát âm "${entry.word}"`}
                aria-label={`Nghe phát âm ${entry.word}`}
              >
                <Volume2 className="w-3 h-3" />
              </button>
            </span>
          </React.Fragment>
        );
      })}
      {providerLabel && (
        <span
          className={`font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 ${
            large ? 'text-[11px]' : 'text-[10px]'
          }`}
        >
          {providerLabel}
        </span>
      )}
    </div>
  );

  return (
    <>
      <aside className="w-full shrink-0 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-slate-800 shadow-2xl p-4 sm:p-5 space-y-4 overflow-y-auto lg:max-h-full lg:w-[430px] xl:w-[460px] max-h-[60vh]">
        {/* Panel Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-[10px] font-bold uppercase tracking-wider text-indigo-300 mb-1.5">
              <ArrowLeftRight className="w-3 h-3" />
              <span>So sánh {entries.length} từ đã chọn</span>
            </div>
            <h2 className="text-lg font-black text-white break-words">
              Đối chiếu các từ được chọn
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Giữ Ctrl + Click để thêm hoặc bỏ chọn node trên bản đồ
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0"
            aria-label="Đóng so sánh"
            title="Xóa chọn nhiều node"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selected Node Pills with quick remove */}
        <div className="flex flex-wrap items-center gap-1.5">
          {entries.map((entry, idx) => {
            const style = getSlotStyle(idx);
            return (
              <span
                key={entry.node.id}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-semibold ${style.badgeClass}`}
              >
                <span className="text-[10px] font-mono opacity-75">{idx + 1}.</span>
                <span>{entry.word}</span>
                <button
                  type="button"
                  onClick={() => onRemoveNode(entry.node.id)}
                  className="p-0.5 rounded hover:bg-slate-900/50 transition-colors"
                  title={`Bỏ "${entry.word}"`}
                  aria-label={`Bỏ ${entry.word}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>

        {/* Comparison Card matching WordComparisonCard format */}
        <section className="p-3.5 rounded-xl bg-slate-950/80 border border-indigo-500/25 space-y-3">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                <span>So sánh các từ đã chọn</span>
              </div>
              {renderWordBadges(false)}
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
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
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
              <span>
                Đang phân tích chuyên sâu 5 khía cạnh cho {entries.length} từ đã chọn...
              </span>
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
      </aside>

      {/* Expanded Side-by-Side Comparison Modal */}
      {isExpandedModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm"
          onClick={() => setIsExpandedModal(false)}
        >
          <div
            className={`w-full max-h-[88vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
              entries.length >= 3 ? 'max-w-6xl' : 'max-w-4xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-950/70 shrink-0">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-400">
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>Đối chiếu các từ đã chọn chi tiết</span>
                </div>
                {renderWordBadges(true)}
              </div>

              <button
                type="button"
                onClick={() => setIsExpandedModal(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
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
