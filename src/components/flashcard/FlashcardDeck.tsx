'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Volume2,
  RotateCw,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  Brain,
  History,
  CheckCircle2,
  Trophy,
  Timer,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { VocabularyWord } from '@/types/vocabulary';
import { useProgress } from '@/contexts/ProgressContext';
import { useSpeech } from '@/hooks/useSpeech';
import { useSwipe } from '@/lib/gestures/useSwipe';
import { DictionaryLinks } from '@/components/word/DictionaryLinks';
import { getFlashcardsUrl, getWordMindMapUrl } from '@/lib/vocabulary-helpers';
import { buildWordStudyUrl } from '@/lib/vocab-study';
import { getCambridgeUrl, getOxfordUrl } from '@/lib/dictionary';
import { useTheme } from '@/contexts/ThemeContext';

const FLASHCARD_RECALL_DURATION_SECONDS = 13;

interface FlashcardDeckProps {
  words: VocabularyWord[];
  deckMode?: string;
  activePhaseId?: string;
  initialWordId?: string;
}

export function FlashcardDeck({
  words,
  deckMode,
  activePhaseId,
  initialWordId,
}: FlashcardDeckProps) {
  const [navIndex, setNavIndex] = useState<number | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [frontSecondsLeft, setFrontSecondsLeft] = useState(FLASHCARD_RECALL_DURATION_SECONDS);
  const [visualImage, setVisualImage] = useState<{
    wordId: string;
    url?: string;
    status: 'loading' | 'ready' | 'error';
  } | null>(null);
  const [isImagePopupOpen, setIsImagePopupOpen] = useState(false);
  const [imagePopupPosition, setImagePopupPosition] = useState<{ x: number; y: number } | null>(null);
  const imageDragRef = useRef<{ pointerId: number; startX: number; startY: number; x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const imageButtonRef = useRef<HTMLButtonElement | null>(null);
  const timerCardIdRef = useRef<string | null>(null);
  const remainingSecondsRef = useRef(FLASHCARD_RECALL_DURATION_SECONDS);
  const { resolvedTheme } = useTheme();
  const { recordReview, recordVocabStudy, vocabStudyState } = useProgress();
  const { speak } = useSpeech();

  const initialWordIndex = initialWordId ? words.findIndex((w) => w.id === initialWordId) : -1;
  const rawIndex = navIndex !== null ? navIndex : initialWordIndex >= 0 ? initialWordIndex : 0;
  const safeIndex = words.length > 0 ? Math.min(rawIndex, words.length - 1) : 0;
  const currentWord = words[safeIndex];

  const generateVisualImage = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!currentWord) return;

    const word = currentWord;
    setVisualImage({ wordId: word.id, status: 'loading' });
    try {
      const params = new URLSearchParams({
        word: word.word,
        query: word.visual.imageKeyword || word.word,
        description: word.visual.imageDescription || word.deepMeaning.coreConcept,
        style: '3d',
      });
      const response = await fetch(`/api/images?${params.toString()}`);
      if (!response.ok) throw new Error('Image generation failed');
      const data = await response.json();
      const imageUrl = data.results?.[0]?.urls?.regular;
      if (!imageUrl) throw new Error('No image returned');
      setVisualImage({ wordId: word.id, url: imageUrl, status: 'ready' });
      setImagePopupPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
      setIsImagePopupOpen(true);
    } catch {
      setVisualImage({ wordId: word.id, status: 'error' });
    }
  };

  useEffect(() => {
    if (!currentWord) {
      timerCardIdRef.current = null;
      remainingSecondsRef.current = FLASHCARD_RECALL_DURATION_SECONDS;
      setFrontSecondsLeft(FLASHCARD_RECALL_DURATION_SECONDS);
      return;
    }

    const isNewCard = timerCardIdRef.current !== currentWord.id;
    if (isNewCard) {
      timerCardIdRef.current = currentWord.id;
      remainingSecondsRef.current = FLASHCARD_RECALL_DURATION_SECONDS;
      setFrontSecondsLeft(FLASHCARD_RECALL_DURATION_SECONDS);
    }

    if (isFlipped) return;

    const deadline = Date.now() + remainingSecondsRef.current * 1000;
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      remainingSecondsRef.current = remaining;
      setFrontSecondsLeft(remaining);
    }, 100);

    return () => {
      window.clearInterval(interval);
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      remainingSecondsRef.current = remaining;
      setFrontSecondsLeft(remaining);
    };
  }, [currentWord?.id, isFlipped]);

  const countdownColors = resolvedTheme === 'light'
    ? frontSecondsLeft <= 2
      ? { text: '#be123c', bg: '#fff1f2', border: '#fda4af', track: '#ffe4e6' }
      : frontSecondsLeft <= 6
        ? { text: '#b45309', bg: '#fffbeb', border: '#fcd34d', track: '#fef3c7' }
        : { text: '#35509a', bg: '#eff6ff', border: '#bfdbfe', track: '#dbeafe' }
    : frontSecondsLeft <= 2
      ? { text: '#fb7185', bg: 'rgba(225, 29, 72, 0.18)', border: 'rgba(251, 113, 133, 0.55)', track: 'rgba(244, 63, 94, 0.2)' }
      : frontSecondsLeft <= 6
        ? { text: '#fbbf24', bg: 'rgba(217, 119, 6, 0.16)', border: 'rgba(251, 191, 36, 0.5)', track: 'rgba(245, 158, 11, 0.2)' }
        : { text: '#a5b4fc', bg: 'rgba(99, 102, 241, 0.14)', border: 'rgba(129, 140, 248, 0.4)', track: 'rgba(129, 140, 248, 0.2)' };

  const flashcardsReturnUrl = currentWord
    ? getFlashcardsUrl({
        mode: deckMode,
        wordId: currentWord.id,
        phaseId: activePhaseId,
      })
    : '/flashcards';

  const wordDetailUrl = currentWord
    ? buildWordStudyUrl(currentWord.id, {
        level: currentWord.level,
        phaseId: activePhaseId,
        from: flashcardsReturnUrl,
      })
    : '/categories';

  const handleRate = (quality: number) => {
    if (!currentWord) return;
    recordReview(currentWord.id, quality);
    recordVocabStudy({
      wordId: currentWord.id,
      studyModeLevel: vocabStudyState?.studyModeLevel || currentWord.level,
      categoryId: currentWord.category,
      source: 'flashcard',
      preserveStudyState: true,
    });

    if (safeIndex + 1 < words.length) {
      setNavIndex(safeIndex + 1);
      setIsFlipped(false);
    } else {
      setCompleted(true);
    }
  };

  // Touch Swipe gestures
  useSwipe(cardRef, {
    onSwipeLeft: () => setIsFlipped((f) => !f),
    onSwipeRight: () => setIsFlipped((f) => !f),
    onSwipeUp: () => {
      if (isFlipped) handleRate(5);
    },
    onSwipeDown: () => {
      if (isFlipped) handleRate(1);
    },
    threshold: 40,
  });

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (completed || !currentWord) return;

      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)));
      if (!isEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key.toLowerCase() === 'p') {
          e.preventDefault();
          speak(currentWord.word);
          return;
        }
        if (e.key.toLowerCase() === 'd') {
          e.preventDefault();
          window.open(wordDetailUrl, '_blank', 'noopener,noreferrer');
          return;
        }
        if (e.key.toLowerCase() === 'c') {
          e.preventDefault();
          window.open(getCambridgeUrl(currentWord.word), '_blank', 'noopener,noreferrer');
          return;
        }
        if (e.key.toLowerCase() === 'o') {
          e.preventDefault();
          window.open(getOxfordUrl(currentWord.word), '_blank', 'noopener,noreferrer');
          return;
        }
        if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          window.open(getWordMindMapUrl(currentWord.id, flashcardsReturnUrl), '_blank', 'noopener,noreferrer');
          return;
        }
        if (e.key.toLowerCase() === 'a' && isFlipped) {
          e.preventDefault();
          if (visualImage?.wordId === currentWord.id && visualImage.url) {
            setImagePopupPosition((position) => position || { x: window.innerWidth / 2, y: window.innerHeight / 2 });
            setIsImagePopupOpen(true);
          } else {
            imageButtonRef.current?.click();
          }
          return;
        }
      }

      if (e.key === 'Escape') setIsImagePopupOpen(false);

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (isFlipped) {
        if (e.key === '1') handleRate(1);
        if (e.key === '2') handleRate(3);
        if (e.key === '3') handleRate(4);
        if (e.key === '4') handleRate(5);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlipped, completed, safeIndex, currentWord, speak, wordDetailUrl, visualImage]);

  if (words.length === 0) {
    return (
      <div className="text-center py-20 px-4 max-w-lg mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto mb-4 border border-indigo-500/20">
          <Sparkles className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Review Queue Is Clean!</h2>
        <p className="text-sm text-slate-400 mb-6">
          You have completed all pending spaced repetition flashcards for today. Browse words to add more to your queue.
        </p>
        <Link
          href="/categories"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition-all"
        >
          <span>Explore Categories</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="text-center py-20 px-4 max-w-md mx-auto">
        <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-6 animate-bounce">
          <Trophy className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black text-white mb-2">Session Complete!</h2>
        <p className="text-sm text-slate-300 mb-6 leading-relaxed">
          You reviewed <strong className="text-indigo-400">{words.length}</strong> words with SM-2 Spaced Repetition. Your daily streak has been refreshed.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => {
              setNavIndex(0);
              setCompleted(false);
              setIsFlipped(false);
            }}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-sm font-bold hover:bg-slate-800 transition-colors"
          >
            Review Again
          </button>
          <Link
            href="/quiz"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold transition-colors text-center"
          >
            Take Practice Quiz
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      {/* Progress Counter */}
      <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
        <span>
          Card {safeIndex + 1} of {words.length}
        </span>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-slate-500">Hint: Phím Space để lật, 1-4 để chấm điểm</span>
          <span className="sm:hidden text-slate-500">Vuốt ngang để lật thẻ</span>
          <div className="w-24 sm:w-32 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
              style={{ width: `${((safeIndex + 1) / words.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Flip Card Container */}
      <div
        ref={cardRef}
        onClick={() => setIsFlipped(!isFlipped)}
        className="cursor-pointer min-h-[380px] rounded-3xl bg-slate-900/90 border-2 border-slate-800 hover:border-indigo-500/50 p-8 flex flex-col justify-between transition-all duration-300 shadow-2xl relative overflow-hidden group select-none touch-pan-y"
      >
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-400 px-2.5 py-1 rounded-full bg-slate-950/80 border border-slate-800 flex items-center gap-1">
            <RotateCw className="w-3 h-3 text-indigo-400 group-hover:rotate-180 transition-transform duration-500" />
            <span>Click to flip</span>
          </span>
        </div>

        <div
          role="timer"
          aria-label={`Thời gian ghi nhớ còn ${frontSecondsLeft} giây`}
          className="absolute top-4 left-4 flex items-center gap-2 rounded-full px-2.5 py-1.5 border backdrop-blur-sm transition-colors duration-300"
          style={{
            color: countdownColors.text,
            backgroundColor: countdownColors.bg,
            borderColor: countdownColors.border,
          }}
        >
          <span className="relative flex h-5 w-5 items-center justify-center">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="none" stroke={countdownColors.track} strokeWidth="2.5" />
              <circle
                cx="12"
                cy="12"
                r="10"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeDasharray={2 * Math.PI * 10}
                strokeDashoffset={2 * Math.PI * 10 * (1 - frontSecondsLeft / FLASHCARD_RECALL_DURATION_SECONDS)}
                strokeLinecap="round"
                className="transition-[stroke-dashoffset] duration-200"
              />
            </svg>
            <Timer className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
          <span className="font-mono text-xs font-bold tabular-nums">00:{String(frontSecondsLeft).padStart(2, '0')}</span>
        </div>

        {!isFlipped ? (
          /* FRONT SIDE */
          <div className="my-auto text-center space-y-4 pt-6">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              {currentWord.category.replace('-', ' ')}
            </span>

            <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight uppercase">
              {currentWord.word}
            </h2>

            <div className="flex items-center justify-center gap-3">
              <span className="font-mono text-xl text-slate-400">
                {currentWord.pronunciation.ipa}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  speak(currentWord.word);
                }}
                aria-keyshortcuts="p"
                title="Nghe phát âm (Phím P)"
                className="p-2 rounded-full bg-slate-800 text-slate-300 hover:text-indigo-400 hover:bg-slate-700 transition-colors"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Stress pattern: <strong className="text-indigo-400">{currentWord.pronunciation.stressPattern}</strong> • {currentWord.pronunciation.syllableBreakdown}
            </p>
          </div>
        ) : (
          /* BACK SIDE */
          <div className="space-y-4 my-auto pt-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <Link
                  href={wordDetailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 text-2xl font-black text-indigo-400 hover:text-indigo-300 hover:underline uppercase transition-colors"
                  title={`Xem chi tiết từ vựng "${currentWord.word}"`}
                  aria-keyshortcuts="d"
                >
                  <span>{currentWord.word}</span>
                  <ArrowUpRight className="w-4 h-4 text-indigo-400/80" />
                </Link>
                <span className="block text-xs font-mono text-slate-400">{currentWord.partOfSpeech.join(', ')}</span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  speak(currentWord.word);
                }}
                aria-keyshortcuts="p"
                title="Nghe phát âm (Phím P)"
                className="p-2 rounded-full bg-slate-800 text-slate-300 hover:text-indigo-400"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {/* Core concept */}
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-400 mb-1 flex items-center gap-1">
                <Brain className="w-3.5 h-3.5" />
                <span>Deep Mindset Concept</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {currentWord.deepMeaning.coreConcept}
              </p>
            </div>

            {/* Etymology */}
            <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 text-xs text-slate-400">
              <span className="font-semibold text-slate-300">Root: </span>
              {currentWord.etymology.origin} "{currentWord.etymology.rootWord}" ({currentWord.etymology.rootMeaning})
            </div>

            {/* Business Example */}
            <div className="p-3 rounded-xl bg-indigo-950/20 border border-indigo-900/30 text-xs text-indigo-200 italic">
              "{currentWord.examples.business[0]}"
            </div>

            {/* Word Detail, Dictionary & Mind Map Quick Links */}
            <div className="pt-2 flex items-center gap-2.5 border-t border-slate-800/60 overflow-x-auto">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <Link
                  href={getWordMindMapUrl(currentWord.id, flashcardsReturnUrl)}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 hover:border-purple-500/60 transition-all shadow-sm"
                  title={`Xem Vocabulary Mind Map của "${currentWord.word}" (Phím M)`}
                >
                  <Brain className="w-3.5 h-3.5 text-purple-400" />
                  <span>Mind Map</span>
                  <kbd className="inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-mono font-semibold rounded bg-purple-950/70 text-purple-200 border border-purple-500/40">M</kbd>
                </Link>
                {visualImage?.wordId === currentWord.id && visualImage.url ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setImagePopupPosition((position) => position || { x: window.innerWidth / 2, y: window.innerHeight / 2 });
                      setIsImagePopupOpen(true);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
                    title="Xem ảnh minh họa"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Ảnh AI</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    ref={imageButtonRef}
                    onClick={generateVisualImage}
                    aria-keyshortcuts="a"
                    title="Tạo ảnh AI (Phím A)"
                    disabled={visualImage?.wordId === currentWord.id && visualImage.status === 'loading'}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 disabled:cursor-wait disabled:opacity-60"
                  >
                    {visualImage?.wordId === currentWord.id && visualImage.status === 'loading' ? (
                      <RotateCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {visualImage?.wordId === currentWord.id && visualImage.status === 'loading'
                        ? 'Đang tạo...'
                        : visualImage?.wordId === currentWord.id && visualImage.status === 'error'
                          ? 'Thử lại ảnh'
                          : 'Tạo ảnh'}
                    </span>
                  </button>
                )}
              </div>
              <div className="shrink-0 whitespace-nowrap"><DictionaryLinks word={currentWord.word} variant="buttons" showShortcuts className="flex-nowrap gap-2.5" /></div>
            </div>
            <p className="text-xs text-slate-400">Phím tắt: A tạo ảnh · C Cambridge · O Oxford · M Mind Map · P phát âm · D chi tiết từ · Space lật thẻ</p>
          </div>
        )}

        <div className="text-center text-[11px] text-slate-500 pt-4">
          Press Spacebar to flip card
        </div>
      </div>

      {isImagePopupOpen && visualImage?.url && visualImage.wordId === currentWord.id && (
        <div
          className="fixed inset-0 z-[100] bg-black/35"
          onClick={() => setIsImagePopupOpen(false)}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Ảnh minh họa từ ${currentWord.word}`}
            onClick={(event) => event.stopPropagation()}
            className="fixed max-h-[90vh] max-w-[94vw] overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl"
            style={{
              left: imagePopupPosition?.x ?? '50%',
              top: imagePopupPosition?.y ?? '50%',
              transform: 'translate(-50%, -50%)',
            }}
          >
            <header
              className="flex cursor-move touch-none items-center justify-between gap-6 border-b border-slate-800 bg-slate-900 px-3 py-2"
              onPointerDown={(event) => {
                if (event.target instanceof HTMLElement && event.target.closest('button')) return;
                const rect = event.currentTarget.parentElement?.getBoundingClientRect();
                if (!rect) return;
                imageDragRef.current = {
                  pointerId: event.pointerId,
                  startX: event.clientX,
                  startY: event.clientY,
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2,
                };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                const drag = imageDragRef.current;
                if (!drag || drag.pointerId !== event.pointerId) return;
                setImagePopupPosition({ x: drag.x + event.clientX - drag.startX, y: drag.y + event.clientY - drag.startY });
              }}
              onPointerUp={(event) => {
                if (imageDragRef.current?.pointerId === event.pointerId) imageDragRef.current = null;
              }}
              onPointerCancel={() => { imageDragRef.current = null; }}
            >
              <span className="text-xs font-semibold text-slate-200">{currentWord.word}</span>
              <button
                type="button"
                aria-label="Đóng ảnh"
                onClick={() => setIsImagePopupOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <img
              src={visualImage.url}
              alt={`Minh họa ${currentWord.word}: ${currentWord.visual.imageDescription}`}
              onError={() => {
                setVisualImage({ wordId: currentWord.id, status: 'error' });
                setIsImagePopupOpen(false);
              }}
              className="block h-auto max-h-[calc(90vh-42px)] w-auto max-w-[94vw] object-contain"
            />
          </section>
        </div>
      )}

      {/* SRS Rating Buttons (Show when flipped) */}
      {isFlipped && (
        <div className="space-y-2 animate-fadeIn">
          <div className="text-center text-xs font-semibold text-slate-400">
            Rate your recall difficulty:
          </div>
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => handleRate(1)}
              className="py-3 px-2 rounded-xl bg-rose-950/40 border border-rose-500/40 hover:bg-rose-900/60 text-rose-300 text-xs font-bold transition-all text-center flex flex-col items-center"
            >
              <span>Again (1)</span>
              <span className="text-[10px] text-slate-400 font-normal">1d</span>
            </button>
            <button
              onClick={() => handleRate(3)}
              className="py-3 px-2 rounded-xl bg-amber-950/40 border border-amber-500/40 hover:bg-amber-900/60 text-amber-300 text-xs font-bold transition-all text-center flex flex-col items-center"
            >
              <span>Hard (2)</span>
              <span className="text-[10px] text-slate-400 font-normal">Effort</span>
            </button>
            <button
              onClick={() => handleRate(4)}
              className="py-3 px-2 rounded-xl bg-indigo-950/40 border border-indigo-500/40 hover:bg-indigo-900/60 text-indigo-300 text-xs font-bold transition-all text-center flex flex-col items-center"
            >
              <span>Good (3)</span>
              <span className="text-[10px] text-slate-400 font-normal">Standard</span>
            </button>
            <button
              onClick={() => handleRate(5)}
              className="py-3 px-2 rounded-xl bg-emerald-950/40 border border-emerald-500/40 hover:bg-emerald-900/60 text-emerald-300 text-xs font-bold transition-all text-center flex flex-col items-center"
            >
              <span>Easy (4)</span>
              <span className="text-[10px] text-slate-400 font-normal">Instant</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
