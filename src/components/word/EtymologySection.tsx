'use client';

import React, { forwardRef, useCallback, useImperativeHandle, useState } from 'react';
import Link from 'next/link';
import { History, BookOpen, Brain, Languages, Loader2 } from 'lucide-react';
import { VocabularyWord } from '@/types/vocabulary';
import { getWordMindMapUrl } from '@/lib/vocabulary-helpers';
import { useTranslate } from '@/hooks/useTranslate';

export interface EtymologySectionHandle {
  toggleVietnameseTranslation: () => void;
}

interface EtymologySectionProps {
  etymology: VocabularyWord['etymology'];
  wordId?: string;
  returnTo?: string;
}

export const EtymologySection = forwardRef<EtymologySectionHandle, EtymologySectionProps>(
  function EtymologySection({ etymology, wordId, returnTo }, ref) {
    const { translate } = useTranslate();
    const [showVietnamese, setShowVietnamese] = useState(false);
    const [translatedEvolution, setTranslatedEvolution] = useState<string | null>(null);
    const [isTranslating, setIsTranslating] = useState(false);
    const [translationError, setTranslationError] = useState(false);

    const toggleVietnameseTranslation = useCallback(async () => {
      if (translatedEvolution) {
        setShowVietnamese((visible) => !visible);
        return;
      }
      if (isTranslating) return;

      setIsTranslating(true);
      setTranslationError(false);
      try {
        const result = await translate(etymology.evolution, { from: 'en', to: 'vi' });
        if (!result.translatedText) throw new Error('Empty translation');
        setTranslatedEvolution(result.translatedText);
        setShowVietnamese(true);
      } catch {
        setTranslationError(true);
      } finally {
        setIsTranslating(false);
      }
    }, [etymology.evolution, isTranslating, translate, translatedEvolution]);

    useImperativeHandle(
      ref,
      () => ({ toggleVietnameseTranslation }),
      [toggleVietnameseTranslation]
    );

    return (
      <div className="rounded-2xl bg-gradient-to-br from-slate-900/90 to-slate-900/40 border border-slate-800 p-6 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 text-indigo-400">
          <History className="w-5 h-5" />
          <h3 className="text-base font-bold uppercase tracking-wider text-slate-200">
            Etymology & Historical Roots
          </h3>
        </div>
        {wordId && (
          <Link
            href={getWordMindMapUrl(wordId, returnTo)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-300 text-xs font-semibold transition-all"
          >
            <Brain className="w-3.5 h-3.5 text-purple-400" />
            <span>Xem Mind Map gốc từ →</span>
          </Link>
        )}
      </div>

      {/* Root Word Pill Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80">
          <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">
            Language of Origin
          </div>
          <div className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <span>{etymology.origin}</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              Root: {etymology.rootWord}
            </span>
          </div>
          <div className="text-sm text-slate-300 mt-2 font-mono bg-slate-900/80 px-2.5 py-1.5 rounded-lg border border-slate-800">
            {etymology.rootMeaning}
          </div>
        </div>

        {etymology.firstRecordedUse && (
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 flex flex-col justify-between">
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-1">
                First Recorded In English
              </div>
              <div className="text-lg font-bold text-slate-100">
                {etymology.firstRecordedUse}
              </div>
            </div>
            {etymology.relatedLanguages && etymology.relatedLanguages.length > 0 && (
              <div className="mt-2 text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Cognates: </span>
                {etymology.relatedLanguages.join(' • ')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Evolution Story */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
            <span>How The Word Evolved</span>
          </div>
          <button
            type="button"
            onClick={toggleVietnameseTranslation}
            disabled={isTranslating}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
              showVietnamese
                ? 'bg-purple-950/60 border-purple-500/50 text-purple-300 shadow-sm'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            } disabled:opacity-60`}
            title="Bật/Tắt hiển thị bản dịch tiếng Việt cho phần lịch sử phát triển của từ"
          >
            {isTranslating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                <span>Đang dịch tiếng Việt...</span>
              </>
            ) : (
              <>
                <Languages className="w-3.5 h-3.5 text-purple-400" />
                <span>{showVietnamese ? 'Ẩn dịch tiếng Việt' : '🇻🇳 Dịch tiếng Việt'}</span>
              </>
            )}
            <kbd className="ml-0.5 rounded border border-purple-500/40 bg-slate-950/60 px-1 py-0.5 text-[9px] text-purple-200">
              Y
            </kbd>
          </button>
        </div>
        <p className="text-sm leading-relaxed text-slate-300 bg-slate-950/40 p-4 rounded-xl border border-slate-800/60">
          {etymology.evolution}
        </p>
        {showVietnamese && translatedEvolution && (
          <p
            lang="vi"
            className="mt-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm leading-relaxed text-emerald-100"
          >
            {translatedEvolution}
          </p>
        )}
        {translationError && (
          <p role="alert" className="mt-2 text-xs text-rose-400">
            Không thể dịch nội dung. Vui lòng thử lại.
          </p>
        )}
      </div>
      </div>
    );
  }
);
