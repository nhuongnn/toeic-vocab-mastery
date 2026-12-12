'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle,
  Zap,
  TrendingUp,
  MessageCircle,
  Bot,
  Compass,
  Target,
  Sparkles,
  Brain,
  History,
  Cloud,
  CloudCheck,
  RefreshCw,
  Keyboard,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { VocabularyWord, WordLevel } from '@/types/vocabulary';
import { VocabStudyLevelMode } from '@/types/progress';
import { useProgress } from '@/contexts/ProgressContext';
import { useChat } from '@/contexts/ChatContext';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  LEVEL_CONFIG,
  getWordPopularityScore,
  getDailyCommunicationScore,
  getWordMindMapUrl,
  getSafeReturnPath,
} from '@/lib/vocabulary-helpers';
import {
  STUDY_NAVIGATION_LEVEL_KEY,
  buildWordStudyUrl,
  filterRecentVocabEntries,
  formatRelativeTimeVi,
  getWordsForStudyContext,
  resolveActivePhase,
} from '@/lib/vocab-study';
import {
  DICTIONARY_OPTIONS,
  DictionaryProvider,
  getDictionaryUrl,
} from '@/lib/dictionary';
import {
  SRS_RATING_OPTIONS,
  WORD_DETAIL_SHORTCUT_HINTS,
  resolveWordDetailShortcut,
} from '@/lib/word-detail-shortcuts';
import { allVocabularyWords, wordsById } from '@/data/vocabulary';
import { PronunciationPlayer, PronunciationPlayerHandle } from './PronunciationPlayer';
import { EtymologySection, EtymologySectionHandle } from './EtymologySection';
import { NativeMindset, NativeMindsetHandle } from './NativeMindset';
import { SentenceExamples, SentenceExamplesHandle } from './SentenceExamples';
import { VisualAssociation } from './VisualAssociation';
import { WordFamilySection } from './WordFamilySection';
import { ToeicTipsSection } from './ToeicTipsSection';
import { VideoSection, VideoSectionHandle } from './VideoSection';
import { AiTutorSection } from './AiTutorSection';
import { DictionaryLinks } from './DictionaryLinks';

interface WordDetailProps {
  word: VocabularyWord;
  previousWordId?: string;
  nextWordId?: string;
  initialLevel?: string;
  initialCategory?: string;
  initialPhase?: string;
  initialFrom?: string;
}

export function WordDetail({
  word,
  previousWordId,
  nextWordId,
  initialLevel,
  initialCategory,
  initialPhase,
  initialFrom,
}: WordDetailProps) {
  const router = useRouter();
  const {
    progress,
    isLoaded,
    recordReview,
    toggleBookmark,
    isBookmarked,
    getCard,
    recentVocabHistory,
    vocabStudyState,
    recordVocabStudy,
    updateVocabStudyState,
    syncStatus,
    forceSync,
  } = useProgress();
  const { state: onboardingState, setCurrentLevel } = useOnboarding();
  const { user, openAuthModal, isAuthModalOpen } = useAuth();
  const { openChat, isOpen: isChatOpen } = useChat();
  const [ratedQuality, setRatedQuality] = useState<number | null>(null);
  const [showShortcutHints, setShowShortcutHints] = useState(false);
  const [showStudyModePanel, setShowStudyModePanel] = useState(false);
  const [activeContentTab, setActiveContentTab] = useState<'meaning' | 'mindset' | 'usage' | 'immersion' | 'toeic'>('meaning');
  const [pendingTranslation, setPendingTranslation] = useState<'evolution' | 'mindset' | 'sentences' | null>(null);
  const [pendingVideoAction, setPendingVideoAction] = useState<'play' | 'replay' | 'previous' | 'next' | 'fullscreen' | null>(null);
  const [shortcutFeedback, setShortcutFeedback] = useState<{
    message: string;
    tone: 'indigo' | 'purple' | 'amber' | 'sky' | 'emerald' | 'rose';
  } | null>(null);
  const [showRecentDrawer, setShowRecentDrawer] = useState(false);
  const [recentScope, setRecentScope] = useState<'mode' | 'path' | 'all'>('mode');
  const hasRecordedVisitRef = useRef<string | null>(null);
  const contentPanelRef = useRef<HTMLDivElement | null>(null);
  const scrollToContentAfterTabChangeRef = useRef(false);
  const pronunciationRef = useRef<PronunciationPlayerHandle | null>(null);
  const etymologyRef = useRef<EtymologySectionHandle | null>(null);
  const mindsetRef = useRef<NativeMindsetHandle | null>(null);
  const sentencesRef = useRef<SentenceExamplesHandle | null>(null);
  const videoRef = useRef<VideoSectionHandle | null>(null);
  const rateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectContentTabFromShortcut = useCallback(
    (tab: typeof activeContentTab) => {
      scrollToContentAfterTabChangeRef.current = true;
      if (activeContentTab === tab) {
        requestAnimationFrame(() =>
          contentPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        );
        scrollToContentAfterTabChangeRef.current = false;
      }
      setActiveContentTab(tab);
    },
    [activeContentTab]
  );

  useEffect(() => {
    if (!scrollToContentAfterTabChangeRef.current) return;
    scrollToContentAfterTabChangeRef.current = false;
    contentPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeContentTab]);

  useEffect(() => {
    if (pendingTranslation === 'evolution' && activeContentTab === 'meaning' && etymologyRef.current) {
      etymologyRef.current.toggleVietnameseTranslation();
      setPendingTranslation(null);
    } else if (pendingTranslation === 'mindset' && activeContentTab === 'mindset' && mindsetRef.current) {
      mindsetRef.current.toggleTranslations();
      setPendingTranslation(null);
    } else if (pendingTranslation === 'sentences' && activeContentTab === 'usage' && sentencesRef.current) {
      sentencesRef.current.toggleVisibleTranslations();
      setPendingTranslation(null);
    }
  }, [activeContentTab, pendingTranslation]);

  useEffect(() => {
    if (!pendingVideoAction || activeContentTab !== 'immersion' || !videoRef.current) return;
    if (pendingVideoAction === 'play') videoRef.current.playYouGlish();
    else if (pendingVideoAction === 'replay') videoRef.current.replay();
    else if (pendingVideoAction === 'previous') videoRef.current.previous();
    else if (pendingVideoAction === 'next') videoRef.current.next();
    else videoRef.current.fullscreen();
    setPendingVideoAction(null);
  }, [activeContentTab, pendingVideoAction]);

  const preferredDict: DictionaryProvider =
    progress?.preferences?.preferredDictionary || 'cambridge';

  useEffect(() => {
    return () => {
      if (rateTimerRef.current) clearTimeout(rateTimerRef.current);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const showShortcutFeedback = useCallback(
    (
      message: string,
      tone: 'indigo' | 'purple' | 'amber' | 'sky' | 'emerald' | 'rose' = 'indigo'
    ) => {
      setShortcutFeedback({ message, tone });
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = setTimeout(() => {
        setShortcutFeedback(null);
      }, 2400);
    },
    []
  );

  const establishedLevel: WordLevel =
    onboardingState.learningPath?.currentLevel ||
    onboardingState.placementResult?.level ||
    'essential';

  // Active level for learning navigation
  const [selectedLevel, setSelectedLevel] = useState<VocabStudyLevelMode>(() => {
    if (
      initialLevel === 'essential' ||
      initialLevel === 'intermediate' ||
      initialLevel === 'advanced' ||
      initialLevel === 'all'
    ) {
      return initialLevel;
    }
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STUDY_NAVIGATION_LEVEL_KEY);
        if (
          saved === 'essential' ||
          saved === 'intermediate' ||
          saved === 'advanced' ||
          saved === 'all'
        ) {
          return saved;
        }
      } catch {
        // ignore
      }
    }
    return word.level;
  });

  const [categoryLock, setCategoryLock] = useState<boolean>(Boolean(initialCategory));
  const [selectedPhaseId, setSelectedPhaseId] = useState<string | null>(initialPhase || null);

  const activePhase = useMemo(() => {
    if (!selectedPhaseId || !onboardingState.learningPath) return null;
    return resolveActivePhase(onboardingState.learningPath, selectedPhaseId);
  }, [selectedPhaseId, onboardingState.learningPath]);

  // Record this word study visit once progress is loaded
  useEffect(() => {
    if (!isLoaded) return;
    if (hasRecordedVisitRef.current === word.id) return;
    hasRecordedVisitRef.current = word.id;

    recordVocabStudy({
      wordId: word.id,
      studyModeLevel: activePhase ? activePhase.wordLevel : selectedLevel,
      categoryId: categoryLock ? word.category : 'all',
      categoryLocked: categoryLock,
      phaseId: activePhase?.id,
      source: activePhase ? 'learning-path' : 'word-detail',
    });
  }, [isLoaded, word.id, word.category, selectedLevel, categoryLock, activePhase, recordVocabStudy]);

  const handleLevelChange = (lvl: VocabStudyLevelMode) => {
    setSelectedLevel(lvl);
    setSelectedPhaseId(null);
    try {
      localStorage.setItem(STUDY_NAVIGATION_LEVEL_KEY, lvl);
    } catch {
      // ignore
    }
    updateVocabStudyState({
      studyModeLevel: lvl,
      activePhaseId: undefined,
      lastWordId: word.id,
    });
  };

  const handleToggleCategoryLock = (checked: boolean) => {
    setCategoryLock(checked);
    updateVocabStudyState({
      categoryLocked: checked,
      lockedCategoryId: checked ? word.category : undefined,
    });
  };

  const handleSelectPhase = (phaseId: string | null) => {
    setSelectedPhaseId(phaseId);
    if (phaseId && onboardingState.learningPath) {
      const matched = resolveActivePhase(onboardingState.learningPath, phaseId);
      if (matched) {
        const shouldKeepCategoryLock =
          categoryLock && matched.categoryIds.includes(word.category);
        if (!shouldKeepCategoryLock && categoryLock) {
          setCategoryLock(false);
        }
        setSelectedLevel(matched.wordLevel);
        updateVocabStudyState({
          activePhaseId: matched.id,
          studyModeLevel: matched.wordLevel,
          categoryLocked: shouldKeepCategoryLock,
          lockedCategoryId: shouldKeepCategoryLock ? word.category : undefined,
          lastWordId: word.id,
        });
        return;
      }
    }
    updateVocabStudyState({
      activePhaseId: undefined,
      studyModeLevel: selectedLevel,
    });
  };

  const handleSyncToLearningPath = (lvl: WordLevel) => {
    setCurrentLevel(lvl);
    setSelectedLevel(lvl);
    try {
      localStorage.setItem(STUDY_NAVIGATION_LEVEL_KEY, lvl);
    } catch {
      // ignore
    }
    updateVocabStudyState({
      studyModeLevel: lvl,
    });
  };

  // Filter word bank according to chosen phase, level & category lock
  const filteredWords = useMemo(() => {
    return getWordsForStudyContext(allVocabularyWords, {
      studyModeLevel: selectedLevel,
      categoryLocked: categoryLock,
      lockedCategoryId: word.category,
      activePhase,
      sortBy: vocabStudyState?.sortBy || 'default',
    });
  }, [selectedLevel, categoryLock, word.category, activePhase, vocabStudyState?.sortBy]);

  const recentFilteredWords = useMemo(() => {
    const scopeMap =
      recentScope === 'mode' ? 'study-mode' : recentScope === 'path' ? 'learning-path' : 'all';
    return filterRecentVocabEntries(recentVocabHistory, wordsById, scopeMap, {
      studyModeLevel: selectedLevel,
      categoryLocked: categoryLock,
      lockedCategoryId: word.category,
      learningPath: onboardingState.learningPath,
      phaseId: activePhase?.id || 'all',
    }).slice(0, 8);
  }, [
    recentVocabHistory,
    recentScope,
    selectedLevel,
    categoryLock,
    word.category,
    onboardingState.learningPath,
    activePhase,
  ]);

  const currentIndex = useMemo(() => {
    return filteredWords.findIndex((w) => w.id === word.id);
  }, [filteredWords, word.id]);

  const prevWord = useMemo(() => {
    if (currentIndex > 0) return filteredWords[currentIndex - 1];
    if (currentIndex === -1 && filteredWords.length > 0) return undefined;
    return previousWordId ? allVocabularyWords.find((w) => w.id === previousWordId) : undefined;
  }, [filteredWords, currentIndex, previousWordId]);

  const nextWord = useMemo(() => {
    if (currentIndex >= 0 && currentIndex < filteredWords.length - 1) {
      return filteredWords[currentIndex + 1];
    }
    if (currentIndex === -1 && filteredWords.length > 0) {
      return filteredWords[0];
    }
    return nextWordId ? allVocabularyWords.find((w) => w.id === nextWordId) : undefined;
  }, [filteredWords, currentIndex, nextWordId]);

  const currentRank = currentIndex >= 0 ? currentIndex + 1 : null;
  const totalInLevel = filteredWords.length;

  const safeFrom = useMemo(() => getSafeReturnPath(initialFrom, ''), [initialFrom]);

  const buildWordUrl = React.useCallback(
    (targetWordId: string) => {
      return buildWordStudyUrl(targetWordId, {
        level: selectedLevel,
        category: categoryLock ? word.category : undefined,
        phaseId: activePhase?.id || undefined,
        from: safeFrom || undefined,
      });
    },
    [selectedLevel, categoryLock, word.category, activePhase, safeFrom]
  );

  const backToCatalogHref = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedLevel !== 'all') params.set('level', selectedLevel);
    if (categoryLock) params.set('category', word.category);
    if (activePhase?.id) params.set('phase', activePhase.id);
    const qs = params.toString();
    return `/categories${qs ? `?${qs}` : ''}`;
  }, [selectedLevel, categoryLock, word.category, activePhase]);

  const backHref = safeFrom || backToCatalogHref;
  const backLabel = useMemo(() => {
    if (safeFrom.startsWith('/flashcards')) return 'Quay lại Flashcards';
    if (safeFrom.startsWith('/mind-map')) return 'Quay lại Mind Map';
    if (safeFrom.startsWith('/review')) return 'Quay lại Ôn tập';
    if (safeFrom) return 'Quay lại';
    return `Kho từ vựng ${
      selectedLevel !== 'all' ? `(${LEVEL_CONFIG[selectedLevel as WordLevel]?.shortLabel})` : ''
    }`;
  }, [safeFrom, selectedLevel]);

  const bookmarked = isBookmarked(word.id);
  const currentCard = getCard(word.id);

  const handleRate = useCallback(
    (quality: number, viaShortcut = false) => {
      recordReview(word.id, quality);
      setRatedQuality(quality);
      if (rateTimerRef.current) {
        clearTimeout(rateTimerRef.current);
      }
      rateTimerRef.current = setTimeout(() => setRatedQuality(null), 3000);
      if (viaShortcut) {
        const matched = SRS_RATING_OPTIONS.find((opt) => opt.quality === quality);
        showShortcutFeedback(
          `✓ Đã đánh giá SRS: ${matched?.label ?? quality}`,
          matched?.tone ?? 'emerald'
        );
      }
    },
    [recordReview, word.id, showShortcutFeedback]
  );

  const openExternalDictionary = useCallback(
    (provider: DictionaryProvider) => {
      const url = getDictionaryUrl(word.word, provider);
      window.open(url, '_blank', 'noopener,noreferrer');
      const name = DICTIONARY_OPTIONS[provider].shortName;
      showShortcutFeedback(
        `📖 Đang mở từ điển ${name}...`,
        provider === 'oxford' ? 'sky' : 'amber'
      );
    },
    [word.word, showShortcutFeedback]
  );

  const openMindMapInNewTab = useCallback(() => {
    const url = getWordMindMapUrl(word.id, buildWordUrl(word.id));
    window.open(url, '_blank', 'noopener,noreferrer');
    showShortcutFeedback('🧠 Đang mở Vocabulary Mind Map...', 'purple');
  }, [word.id, buildWordUrl, showShortcutFeedback]);

  // Keyboard shortcuts:
  // P -> Pronounce, Y -> Vietnamese translation, M -> Mind Map, C/O/D -> Dictionaries,
  // N/T/V/I/A -> content tabs, G/L/K -> play/replay/pause, [/]-> track, F -> fullscreen, 1-4 -> SRS Rating,
  // ArrowLeft/ArrowRight -> Prev/Next word, Escape -> Back
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditableTarget = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );
      const hasExternalOverlay = Boolean(
        document.querySelector('[data-selection-translator="true"]')
      );

      const action = resolveWordDetailShortcut({
        key: e.key,
        code: e.code,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        isComposing: e.isComposing,
        keyCode: e.keyCode,
        defaultPrevented: e.defaultPrevented,
        isEditableTarget,
        isChatOpen,
        isAuthModalOpen,
        hasExternalOverlay,
        hasPrevWord: Boolean(prevWord),
        hasNextWord: Boolean(nextWord),
      });

      if (action.type === 'none') return;

      e.preventDefault();

      switch (action.type) {
        case 'back':
          videoRef.current?.stop();
          router.back();
          break;
        case 'next_word':
          if (nextWord) {
            videoRef.current?.stop();
            router.push(buildWordUrl(nextWord.id));
          }
          break;
        case 'prev_word':
          if (prevWord) {
            videoRef.current?.stop();
            router.push(buildWordUrl(prevWord.id));
          }
          break;
        case 'pronounce':
          pronunciationRef.current?.play();
          showShortcutFeedback(`🔊 Phát âm: ${word.word}`, 'indigo');
          break;
        case 'translate_vi':
          if (etymologyRef.current) {
            etymologyRef.current.toggleVietnameseTranslation();
          } else {
            setPendingTranslation('evolution');
            selectContentTabFromShortcut('meaning');
          }
          showShortcutFeedback('🇻🇳 Dịch How The Word Evolved', 'emerald');
          break;
        case 'translate_mindset':
          if (mindsetRef.current) {
            mindsetRef.current.toggleTranslations();
          } else {
            setPendingTranslation('mindset');
            selectContentTabFromShortcut('mindset');
          }
          showShortcutFeedback('🇻🇳 Dịch Native Speaker Mindset', 'emerald');
          break;
        case 'translate_sentences':
          if (sentencesRef.current) {
            sentencesRef.current.toggleVisibleTranslations();
          } else {
            setPendingTranslation('sentences');
            selectContentTabFromShortcut('usage');
          }
          showShortcutFeedback('🇻🇳 Dịch các câu ví dụ', 'emerald');
          break;
        case 'mind_map':
          openMindMapInNewTab();
          break;
        case 'dict_cambridge':
          openExternalDictionary('cambridge');
          break;
        case 'dict_oxford':
          openExternalDictionary('oxford');
          break;
        case 'dict_default':
          openExternalDictionary(preferredDict);
          break;
        case 'srs_rate':
          handleRate(action.quality, true);
          break;
        case 'content_tab':
          selectContentTabFromShortcut(action.tab);
          showShortcutFeedback(`Đã chuyển tab: ${action.label}`, 'indigo');
          break;
        case 'play_youglish':
          if (videoRef.current) {
            videoRef.current.playYouGlish();
          } else {
            setPendingVideoAction('play');
            selectContentTabFromShortcut('immersion');
          }
          showShortcutFeedback('▶ Phát video YouGlish', 'rose');
          break;
        case 'replay_video':
          if (videoRef.current) {
            videoRef.current.replay();
          } else {
            setPendingVideoAction('replay');
            selectContentTabFromShortcut('immersion');
          }
          showShortcutFeedback('↻ Phát lại video', 'rose');
          break;
        case 'toggle_video_playback':
          if (videoRef.current) videoRef.current.togglePlayback();
          else selectContentTabFromShortcut('immersion');
          showShortcutFeedback('⏯ Phát / tạm dừng video YouGlish', 'rose');
          break;
        case 'previous_video':
          if (videoRef.current) videoRef.current.previous();
          else {
            setPendingVideoAction('previous');
            selectContentTabFromShortcut('immersion');
          }
          showShortcutFeedback('⏮ Video trước trên YouGlish', 'rose');
          break;
        case 'next_video':
          if (videoRef.current) videoRef.current.next();
          else {
            setPendingVideoAction('next');
            selectContentTabFromShortcut('immersion');
          }
          showShortcutFeedback('⏭ Video tiếp theo trên YouGlish', 'rose');
          break;
        case 'fullscreen_video':
          if (videoRef.current) videoRef.current.fullscreen();
          else selectContentTabFromShortcut('immersion');
          showShortcutFeedback(
            videoRef.current ? '⛶ Toàn màn hình video' : 'Mở tab video; nhấn F lần nữa để toàn màn hình',
            'rose'
          );
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    nextWord,
    prevWord,
    buildWordUrl,
    router,
    isChatOpen,
    isAuthModalOpen,
    word.id,
    word.word,
    preferredDict,
    selectContentTabFromShortcut,
    openExternalDictionary,
    openMindMapInNewTab,
    handleRate,
    showShortcutFeedback,
  ]);

  const handleOpenAi = () => {
    openChat(
      undefined,
      {
        id: `word-${word.id}`,
        type: 'word',
        word: word.word,
        category: word.category,
        level: word.level,
        meaning: word.deepMeaning?.coreConcept,
        ipa: word.pronunciation?.ipa,
        partOfSpeech: word.partOfSpeech,
        synonyms: word.synonyms,
        antonyms: word.antonyms,
      },
      { append: true }
    );
  };

  return (
    <article className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Link
            href={backHref}
            className={`flex items-center gap-1.5 text-xs font-semibold transition-colors ${
              safeFrom.startsWith('/flashcards')
                ? 'px-3 py-1.5 rounded-xl bg-pink-500/10 border border-pink-500/30 text-pink-300 hover:bg-pink-500/20 hover:text-pink-200'
                : safeFrom
                ? 'px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 hover:text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{backLabel}</span>
          </Link>
          {safeFrom && (
            <Link
              href={backToCatalogHref}
              className="hidden sm:inline-flex items-center text-xs font-medium text-slate-500 hover:text-slate-300 transition-colors"
            >
              Kho từ vựng
            </Link>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <DictionaryLinks word={word.word} variant="dropdown" showShortcuts />

          <Link
            href={getWordMindMapUrl(word.id, buildWordUrl(word.id))}
            title="Xem Vocabulary Mind Map của từ này (Phím M)"
            aria-label="Xem Vocabulary Mind Map của từ này (Phím M)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 text-xs font-semibold transition-all shadow-sm"
          >
            <Brain className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">Mind Map</span>
            <kbd className="inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-mono font-semibold rounded bg-purple-950/70 text-purple-200 border border-purple-500/40">
              M
            </kbd>
          </Link>

          <button
            onClick={handleOpenAi}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-xs font-semibold transition-all shadow-sm"
          >
            <Bot className="w-3.5 h-3.5 text-indigo-400" />
            <span>Hỏi AI Tutor</span>
          </button>

          <button
            onClick={() => toggleBookmark(word.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
              bookmarked
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-amber-400' : ''}`} />
            <span>{bookmarked ? 'Đã lưu' : 'Lưu từ'}</span>
          </button>
        </div>
      </div>

      {/* Hero Header */}
      <header className="rounded-3xl bg-gradient-to-br from-indigo-950/60 via-slate-900/90 to-purple-950/40 border border-slate-800 p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {word.category.replace('-', ' ')}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  LEVEL_CONFIG[word.level]?.badgeClass || 'bg-slate-800 text-slate-400'
                }`}
                title={LEVEL_CONFIG[word.level]?.description}
              >
                {LEVEL_CONFIG[word.level]?.label || word.level}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                <TrendingUp className="w-3 h-3 text-indigo-400" />
                <span>TOEIC: {getWordPopularityScore(word)}/10</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                <MessageCircle className="w-3 h-3 text-emerald-400" />
                <span>Daily: {getDailyCommunicationScore(word)}/10</span>
              </span>
              {currentCard && currentCard.repetitions > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  <span>SRS Streak: {currentCard.repetitions}</span>
                </span>
              )}
            </div>

            <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight uppercase">
              {word.word}
            </h1>
            <p className="text-slate-300 text-sm sm:text-base mt-2 max-w-2xl leading-relaxed">
              {word.deepMeaning.coreConcept}
            </p>

            {/* Quick Dictionary & Mind Map lookup buttons */}
            <div className="mt-4 flex flex-nowrap items-center gap-2.5 overflow-x-auto pb-1">
              <span className="text-xs text-slate-400 font-medium whitespace-nowrap shrink-0">Tra cứu &amp; Khám phá:</span>
              <div className="shrink-0 whitespace-nowrap"><DictionaryLinks word={word.word} variant="buttons" showShortcuts className="flex-nowrap gap-2.5" /></div>
              <Link
                href={getWordMindMapUrl(word.id, buildWordUrl(word.id))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 hover:border-purple-500/60 transition-all shadow-sm group whitespace-nowrap shrink-0"
                title={`Mở Vocabulary Mind Map của "${word.word}" (Phím M)`}
              >
                <Brain className="w-3.5 h-3.5 text-purple-400 group-hover:scale-110 transition-transform" />
                <span>Vocabulary Mind Map</span>
                <kbd className="inline-flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-mono font-semibold rounded bg-purple-950/70 text-purple-200 border border-purple-500/40">
                  M
                </kbd>
              </Link>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Phím tắt: <kbd className="font-mono text-slate-300">C</kbd> Cambridge ·{' '}
              <kbd className="font-mono text-slate-300">O</kbd> Oxford ·{' '}
              <kbd className="font-mono text-slate-300">M</kbd> Vocabulary Mind Map
            </p>
          </div>

          {/* Quick parts of speech tag */}
          <div className="flex flex-wrap gap-1.5 self-start md:self-end">
            {word.partOfSpeech.map((pos) => (
              <span
                key={pos}
                className="px-3 py-1 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-mono font-bold text-indigo-300"
              >
                {pos}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Word content tabs */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-2">
        <div
          role="tablist"
          aria-label="Nội dung từ vựng"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5"
        >
          {([
            ['meaning', 'Nghĩa & phát âm'],
            ['mindset', 'Tư duy bản xứ'],
            ['usage', 'Ví dụ & họ từ'],
            ['immersion', 'Video'],
            ['toeic', 'TOEIC & AI'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`word-tab-${id}`}
              aria-selected={activeContentTab === id}
              aria-controls={`word-panel-${id}`}
              onClick={() => setActiveContentTab(id)}
              className={`rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                activeContentTab === id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <div
        ref={contentPanelRef}
        role="tabpanel"
        id={`word-panel-${activeContentTab}`}
        aria-labelledby={`word-tab-${activeContentTab}`}
        className="space-y-8 scroll-mt-24"
      >
      {activeContentTab === 'meaning' && <>
        <PronunciationPlayer
          ref={pronunciationRef}
          word={word.word}
          ipa={word.pronunciation.ipa}
          syllables={word.pronunciation.syllableBreakdown}
          stressPattern={word.pronunciation.stressPattern}
          commonMistakes={word.pronunciation.commonMistakes}
          audioUrl={word.pronunciation.audioUrl}
          showShortcut
        />
        <EtymologySection ref={etymologyRef} etymology={word.etymology} wordId={word.id} returnTo={buildWordUrl(word.id)} />
      </>}
      {activeContentTab === 'mindset' && (
        <NativeMindset ref={mindsetRef} nativeMindset={word.nativeMindset} deepMeaning={word.deepMeaning} />
      )}
      {activeContentTab === 'usage' && <>
        <VisualAssociation visual={word.visual} word={word.word} wordId={word.id} />
        <SentenceExamples ref={sentencesRef} examples={word.examples} word={word.word} />
        <WordFamilySection
          wordFamily={word.wordFamily}
          synonyms={word.synonyms}
          antonyms={word.antonyms}
          currentWord={word.word}
          wordId={word.id}
          returnTo={buildWordUrl(word.id)}
        />
      </>}
      {activeContentTab === 'toeic' && <>
        <ToeicTipsSection
          toeicContext={word.toeicContext}
          frequency={word.toeicFrequency}
          dailyFrequencyScore={getDailyCommunicationScore(word)}
        />
        <AiTutorSection word={word} />
      </>}
      {activeContentTab === 'immersion' && (
        <VideoSection
          ref={videoRef}
          key={word.id}
          video={word.video}
          word={word.word}
          category={word.category}
        />
      )}
      </div>

      {/* SRS Recall Self-Check Bar */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-indigo-400">
            <Zap className="w-5 h-5" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-100">
              Spaced Repetition Memory Rating
            </h3>
            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 bg-slate-950/80 border border-slate-800 px-2 py-0.5 rounded-md">
              Phím 1 - 4
            </span>
          </div>
          {ratedQuality !== null && (
            <span className="text-xs text-emerald-400 font-semibold animate-pulse">
              ✓ Review logged in SRS engine!
            </span>
          )}
        </div>
        <p className="text-xs text-slate-400">
          How confident are you using this word naturally? Rate your active recall to schedule the next optimal review interval:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SRS_RATING_OPTIONS.map((option) => {
            const isSelected = ratedQuality === option.quality;
            const toneStyles = {
              rose: isSelected
                ? 'border-rose-400 bg-rose-950/40 text-rose-200 ring-2 ring-rose-500/40 scale-[1.02]'
                : 'border-rose-500/30 hover:border-rose-500 hover:bg-rose-950/20 text-rose-300',
              amber: isSelected
                ? 'border-amber-400 bg-amber-950/40 text-amber-200 ring-2 ring-amber-500/40 scale-[1.02]'
                : 'border-amber-500/30 hover:border-amber-500 hover:bg-amber-950/20 text-amber-300',
              indigo: isSelected
                ? 'border-indigo-400 bg-indigo-950/40 text-indigo-200 ring-2 ring-indigo-500/40 scale-[1.02]'
                : 'border-indigo-500/30 hover:border-indigo-500 hover:bg-indigo-950/20 text-indigo-300',
              emerald: isSelected
                ? 'border-emerald-400 bg-emerald-950/40 text-emerald-200 ring-2 ring-emerald-500/40 scale-[1.02]'
                : 'border-emerald-500/30 hover:border-emerald-500 hover:bg-emerald-950/20 text-emerald-300',
            }[option.tone];

            const kbdStyles = {
              rose: 'bg-rose-950/70 text-rose-200 border-rose-500/40',
              amber: 'bg-amber-950/70 text-amber-200 border-amber-500/40',
              indigo: 'bg-indigo-950/70 text-indigo-200 border-indigo-500/40',
              emerald: 'bg-emerald-950/70 text-emerald-200 border-emerald-500/40',
            }[option.tone];

            return (
              <button
                key={option.quality}
                type="button"
                onClick={() => handleRate(option.quality)}
                title={`${option.label} — ${option.description} (Phím ${option.shortcutKey})`}
                className={`relative p-3 rounded-xl bg-slate-950 border text-xs font-semibold transition-all text-center cursor-pointer ${toneStyles}`}
              >
                <kbd
                  className={`hidden sm:inline-flex items-center justify-center min-w-5 h-5 px-1 text-[10px] font-mono font-bold rounded border absolute top-2 right-2 ${kbdStyles}`}
                >
                  {option.shortcutKey}
                </kbd>
                <div className="text-sm font-bold block mb-0.5">{option.label}</div>
                <div className="text-[10px] text-slate-400">{option.description}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Prev / Next Footer Controls */}
      <footer className="pt-6 border-t border-slate-800 space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-indigo-400" />
            <span>
              {activePhase ? 'Đang học theo lộ trình: ' : 'Cấp độ đang học: '}
              <strong className="text-white">
                {activePhase
                  ? activePhase.title
                  : selectedLevel === 'all'
                  ? 'Tất cả các từ'
                  : LEVEL_CONFIG[selectedLevel as WordLevel]?.label}
              </strong>
            </span>
          </div>
          {currentRank && (
            <span className="font-mono text-xs text-slate-400">
              {currentRank} / {totalInLevel} ({Math.round((currentRank / totalInLevel) * 100)}%)
            </span>
          )}
        </div>

        {/* Progress Bar in Level */}
        {currentRank && (
          <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
              style={{ width: `${Math.round((currentRank / totalInLevel) * 100)}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-4 pt-1">
          {prevWord ? (
            <Link
              href={buildWordUrl(prevWord.id)}
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 transition-all group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform text-indigo-400" />
              <div className="text-left">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                  Từ trước
                </div>
                <div className="font-bold text-white truncate max-w-[120px] sm:max-w-[200px]">
                  {prevWord.word}
                </div>
              </div>
            </Link>
          ) : (
            <div className="text-xs text-slate-500 italic px-2">Đầu danh sách cấp độ</div>
          )}

          {nextWord ? (
            <Link
              href={buildWordUrl(nextWord.id)}
              className="flex items-center gap-3 px-5 py-2.5 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/30 group"
            >
              <div className="text-right">
                <div className="text-[10px] text-indigo-200 uppercase tracking-wider font-bold">
                  Từ tiếp theo (
                  {activePhase
                    ? activePhase.title.split(':')[0]
                    : selectedLevel !== 'all'
                    ? LEVEL_CONFIG[selectedLevel as WordLevel]?.shortLabel
                    : 'Tiếp theo'}
                  )
                </div>
                <div className="font-bold truncate max-w-[120px] sm:max-w-[200px]">
                  {nextWord.word}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          ) : (
            <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 px-2">
              <CheckCircle className="w-4 h-4" />
              <span>Đã hoàn thành toàn bộ từ cấp độ {selectedLevel}!</span>
            </div>
          )}
        </div>
      </footer>

      {/* Learning Level Navigation & Path Banner */}
      <section className={`rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl ${showStudyModePanel ? 'p-4 sm:p-5 space-y-3.5' : 'px-3 py-2 shadow-md'}`}>
        {!showStudyModePanel ? (
          <button
            type="button"
            onClick={() => setShowStudyModePanel(true)}
            aria-expanded="false"
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Compass className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-white uppercase tracking-wider">Chế độ học từ</span>
            </span>
            <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
              Mở <ChevronDown className="w-3.5 h-3.5" />
            </span>
          </button>
        ) : (
        <>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Chế độ học từ:
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    selectedLevel === 'all'
                      ? 'bg-slate-800 text-slate-200 border-slate-700'
                      : LEVEL_CONFIG[selectedLevel as WordLevel]?.badgeClass
                  }`}
                >
                  {selectedLevel === 'all'
                    ? 'Tất cả cấp độ'
                    : LEVEL_CONFIG[selectedLevel as WordLevel]?.label}
                </span>

                {onboardingState.learningPath && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                      selectedLevel === establishedLevel
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    <Target className="w-3 h-3 text-emerald-400" />
                    <span>Lộ trình mục tiêu: {LEVEL_CONFIG[establishedLevel]?.shortLabel}</span>
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                {currentRank ? (
                  <span>
                    Từ số <strong className="text-white">{currentRank}</strong> /{' '}
                    <strong className="text-white">{totalInLevel.toLocaleString()}</strong> trong{' '}
                    <span className="text-indigo-300 font-semibold">
                      {activePhase
                        ? activePhase.title.split(':')[0]
                        : selectedLevel === 'all'
                        ? 'kho từ'
                        : LEVEL_CONFIG[selectedLevel as WordLevel]?.shortLabel}
                    </span>
                  </span>
                ) : (
                  <span className="text-amber-400">
                    Từ hiện tại là {word.level}. Bạn đang chọn xem danh sách{' '}
                    {activePhase ? activePhase.title.split(':')[0] : selectedLevel}.
                  </span>
                )}
                {categoryLock && (
                  <span className="text-indigo-400 text-[11px]">
                    • Khóa theo chủ đề: <strong>{word.category}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Level Switcher Pills */}
          <div className="flex items-center gap-1.5 flex-wrap self-start md:self-auto">
            {(['essential', 'intermediate', 'advanced', 'all'] as const).map((lvl) => {
              const isActive = selectedLevel === lvl;
              const label =
                lvl === 'essential'
                  ? 'Căn bản'
                  : lvl === 'intermediate'
                  ? 'Trung cấp'
                  : lvl === 'advanced'
                  ? 'Nâng cao'
                  : 'Tất cả';

              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleLevelChange(lvl)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                    isActive
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/30 scale-[1.02]'
                      : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Lock, Learning Path Mode, Recent Words & Sync Controls */}
        <div className="pt-2.5 border-t border-slate-800/70 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer text-slate-400 hover:text-slate-300">
              <input
                type="checkbox"
                checked={categoryLock}
                onChange={(e) => handleToggleCategoryLock(e.target.checked)}
                className="rounded bg-slate-950 border-slate-800 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
              />
              <span>
                Chỉ học trong chủ đề &ldquo;{word.category}&rdquo; ({filteredWords.length} từ)
              </span>
            </label>

            <div className="flex items-center gap-2 flex-wrap">
              {selectedLevel !== 'all' && selectedLevel !== establishedLevel && (
                <button
                  type="button"
                  onClick={() => handleSyncToLearningPath(selectedLevel as WordLevel)}
                  className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Đặt &ldquo;{LEVEL_CONFIG[selectedLevel as WordLevel]?.shortLabel}&rdquo; làm Cấp độ Lộ trình mặc định</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowRecentDrawer((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                  showRecentDrawer
                    ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <History className="w-3.5 h-3.5 text-indigo-400" />
                <span>Từ học gần nhất ({recentVocabHistory.length})</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => forceSync()}
                  disabled={syncStatus === 'syncing'}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 hover:border-emerald-500/40 text-[11px] font-semibold text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
                  title="Đồng bộ tiến độ từ vựng giữa các thiết bị"
                >
                  {syncStatus === 'syncing' ? (
                    <RefreshCw className="w-3 h-3 animate-spin text-indigo-400" />
                  ) : (
                    <CloudCheck className="w-3 h-3 text-emerald-400" />
                  )}
                  <span>{syncStatus === 'syncing' ? 'Đang đồng bộ' : 'Đã đồng bộ'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 hover:bg-indigo-500/20 text-[11px] font-semibold text-indigo-300 transition-colors cursor-pointer"
                >
                  <Cloud className="w-3 h-3 text-indigo-400" />
                  <span>Đồng bộ thiết bị</span>
                </button>
              )}
            </div>
          </div>

          {/* Learning Path Phase Switcher */}
          {onboardingState.learningPath && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[11px] text-slate-400 font-semibold mr-1">
                Lộ trình {onboardingState.learningPath.targetScore}+:
              </span>
              {onboardingState.learningPath.phases.map((phase, idx) => {
                const isSelected = activePhase?.id === phase.id;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => handleSelectPhase(isSelected ? null : phase.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-purple-600 text-white border-purple-500 shadow-sm'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-purple-500/40'
                    }`}
                  >
                    Giai đoạn {idx + 1} ({phase.wordLevel})
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick Recent Words Drawer */}
          {showRecentDrawer && (
            <div className="p-3 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'mode', label: 'Theo chế độ hiện tại' },
                      { id: 'path', label: 'Theo lộ trình' },
                      { id: 'all', label: 'Tất cả gần đây' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRecentScope(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        recentScope === tab.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <Link
                  href={backToCatalogHref}
                  className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300"
                >
                  Xem đầy đủ trong Kho từ vựng →
                </Link>
              </div>

              {recentFilteredWords.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {recentFilteredWords.map((entry) => {
                    const rw = wordsById[entry.wordId];
                    if (!rw) return null;
                    const isCurrent = rw.id === word.id;
                    return (
                      <Link
                        key={entry.wordId}
                        href={buildWordUrl(rw.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all ${
                          isCurrent
                            ? 'bg-indigo-600/25 border-indigo-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-indigo-500/40 hover:text-white'
                        }`}
                      >
                        <span className="uppercase">{rw.word}</span>
                        <span className="text-[10px] text-slate-400 font-normal">
                          ({formatRelativeTimeVi(entry.viewedAt)})
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400">
                  Chưa có từ vựng nào trong bộ lọc gần đây này.
                </div>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowStudyModePanel(false)}
          aria-expanded="true"
          aria-label="Thu gọn chế độ học từ"
          className="flex w-full items-center justify-end gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
        >
          <ChevronUp className="w-3.5 h-3.5" /> Thu gọn
        </button>
        </>
        )}
      </section>

      {/* Keyboard Shortcuts Help */}
      <section className="rounded-2xl bg-slate-900/70 border border-slate-800/80 text-[11px] text-slate-400">
        <button
          type="button"
          aria-expanded={showShortcutHints}
          aria-controls="word-shortcut-hints"
          onClick={() => setShowShortcutHints((visible) => !visible)}
          className="flex w-full items-center gap-2 px-4 py-2.5 text-left font-semibold text-slate-300 hover:text-white transition-colors"
        >
          <Keyboard className="w-3.5 h-3.5 text-indigo-400" />
          <span>{showShortcutHints ? 'Ẩn hướng dẫn phím tắt' : 'Hiện hướng dẫn phím tắt'}</span>
        </button>
        {showShortcutHints && (
          <div id="word-shortcut-hints" className="flex items-center gap-x-3.5 gap-y-2 flex-wrap px-4 pb-3">
            {WORD_DETAIL_SHORTCUT_HINTS.map((hint) => (
              <span key={hint.label} className="inline-flex items-center gap-1">
                {hint.keys.map((k) => (
                  <kbd
                    key={k}
                    className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-[10px] font-mono font-semibold rounded bg-slate-950 text-slate-200 border border-slate-700/80"
                  >
                    {k}
                  </kbd>
                ))}
                <span>{hint.label}</span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Keyboard Shortcut Toast Feedback */}
      {shortcutFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <div
            className={`px-4 py-2 rounded-full border backdrop-blur-md shadow-2xl text-xs font-semibold whitespace-nowrap ${
              {
                indigo: 'bg-slate-900/95 border-indigo-500/50 text-indigo-200',
                purple: 'bg-slate-900/95 border-purple-500/50 text-purple-200',
                amber: 'bg-slate-900/95 border-amber-500/50 text-amber-200',
                sky: 'bg-slate-900/95 border-sky-500/50 text-sky-200',
                emerald: 'bg-slate-900/95 border-emerald-500/50 text-emerald-200',
                rose: 'bg-slate-900/95 border-rose-500/50 text-rose-200',
              }[shortcutFeedback.tone]
            }`}
          >
            {shortcutFeedback.message}
          </div>
        </div>
      )}
    </article>
  );
}
