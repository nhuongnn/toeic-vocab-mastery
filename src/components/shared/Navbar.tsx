'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useProgress } from '@/contexts/ProgressContext';
import { useMounted } from '@/hooks/useMounted';
import { AuthButton } from './AuthButton';
import { FocusTimerQuickToggle } from '@/components/focus-timer/FocusTimerQuickToggle';
import {
  Sparkles,
  Layers,
  FileText,
  Trophy,
  Flame,
  Search,
  Menu,
  X,
  ChevronDown,
  BookOpen,
  Headphones,
  BookOpenCheck,
  PenTool,
  Dumbbell,
  Zap,
  Puzzle,
  Compass,
  Settings,
  Bot,
  ArrowRight,
  MessageSquare,
  Bookmark,
  Brain,
  CodeXml,
} from 'lucide-react';
import { allVocabularyWords } from '@/data/vocabulary';
import { LEVEL_CONFIG } from '@/lib/vocabulary-helpers';

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { progress, dueCount, customItems } = useProgress();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<typeof allVocabularyWords>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [isMac, setIsMac] = useState(false);
  const mounted = useMounted();
  const [activeDropdown, setActiveDropdown] = useState<'skills' | 'practice' | null>(null);

  const dropdownTimerRef = useRef<NodeJS.Timeout | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const resultsListRef = useRef<HTMLDivElement>(null);
  const prevPathnameRef = useRef(pathname);

  // Detect Mac vs Windows/Linux for keyboard badge
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsMac(/(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent));
    }
  }, []);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K and '/')
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const isK = e.key === 'k' || e.key === 'K';
      const isModK = isK && (e.ctrlKey || e.metaKey);

      const target = e.target as HTMLElement | null;
      const isEditing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);

      if (isModK) {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileMenuOpen(true);
          setTimeout(() => {
            mobileSearchInputRef.current?.focus();
            mobileSearchInputRef.current?.select();
          }, 50);
        } else {
          setSearchFocused(true);
          setTimeout(() => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
          }, 20);
        }
        return;
      }

      // Shortcut '/' opens search when not currently typing in an input
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditing) {
        // If on pages with dedicated local filter search (categories or notebook), let those handle '/'
        if (pathname === '/categories' || pathname === '/notebook') {
          return;
        }
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileMenuOpen(true);
          setTimeout(() => {
            mobileSearchInputRef.current?.focus();
            mobileSearchInputRef.current?.select();
          }, 50);
        } else {
          setSearchFocused(true);
          setTimeout(() => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
          }, 20);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [pathname]);

  // Auto scroll highlighted search item into view
  useEffect(() => {
    if (selectedIndex >= 0 && resultsListRef.current) {
      const itemEl = resultsListRef.current.children[selectedIndex] as HTMLElement | undefined;
      if (itemEl) {
        itemEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  // Listen for clicks outside search dropdown to close it gracefully
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
        setSelectedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close dropdowns on page route change
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      setActiveDropdown(null);
      setMobileMenuOpen(false);
      setSearchFocused(false);
      setSearchQuery('');
      setSelectedIndex(-1);
    }
  }, [pathname]);

  const streak = mounted ? progress.stats.currentStreak : 0;
  const safeDueCount = mounted ? dueCount : 0;

  const handleMouseEnter = (menu: 'skills' | 'practice') => {
    if (dropdownTimerRef.current) {
      clearTimeout(dropdownTimerRef.current);
    }
    setActiveDropdown(menu);
  };

  const handleMouseLeave = () => {
    dropdownTimerRef.current = setTimeout(() => {
      setActiveDropdown(null);
    }, 150);
  };

  const handleSearch = (q: string) => {
    setSearchQuery(q);
    setSelectedIndex(-1);
    const trimmed = q.trim().toLowerCase();
    if (!trimmed) {
      setSearchResults([]);
      setTotalMatches(0);
      return;
    }

    const allMatches = allVocabularyWords.filter((w) => {
      const matchWord = w.word.toLowerCase().includes(trimmed);
      const matchConcept = w.deepMeaning?.coreConcept?.toLowerCase().includes(trimmed);
      const matchRoot = w.etymology?.rootWord?.toLowerCase().includes(trimmed);
      const matchPos = w.partOfSpeech?.some((p) => p.toLowerCase().includes(trimmed));
      return matchWord || matchConcept || matchRoot || matchPos;
    });

    // Prioritize exact match and words starting with the query
    allMatches.sort((a, b) => {
      const aWord = a.word.toLowerCase();
      const bWord = b.word.toLowerCase();
      const aExact = aWord === trimmed;
      const bExact = bWord === trimmed;
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;

      const aStarts = aWord.startsWith(trimmed);
      const bStarts = bWord.startsWith(trimmed);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      const aWordMatch = aWord.includes(trimmed);
      const bWordMatch = bWord.includes(trimmed);
      if (aWordMatch && !bWordMatch) return -1;
      if (!aWordMatch && bWordMatch) return 1;

      return 0;
    });

    setTotalMatches(allMatches.length);
    setSearchResults(allMatches.slice(0, 10));
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const totalItems = searchResults.length + (totalMatches > 0 ? 1 : 0);
    const hasDropdown = searchFocused && searchQuery.trim().length > 0;

    if (e.key === 'ArrowDown') {
      if (hasDropdown && totalItems > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1 < totalItems ? prev + 1 : 0));
      }
    } else if (e.key === 'ArrowUp') {
      if (hasDropdown && totalItems > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : totalItems - 1));
      }
    } else if (e.key === 'Enter') {
      const trimmed = searchQuery.trim();
      if (!trimmed) return;
      e.preventDefault();

      if (selectedIndex >= 0 && selectedIndex < searchResults.length) {
        const word = searchResults[selectedIndex];
        router.push(`/word/${word.id}`);
        setSearchFocused(false);
        setMobileMenuOpen(false);
        setSelectedIndex(-1);
      } else if (selectedIndex === searchResults.length && totalMatches > 0) {
        router.push(`/categories?search=${encodeURIComponent(trimmed)}`);
        setSearchFocused(false);
        setMobileMenuOpen(false);
        setSelectedIndex(-1);
      } else {
        const exactMatch = allVocabularyWords.find(
          (w) => w.word.toLowerCase() === trimmed.toLowerCase()
        );
        if (exactMatch) {
          router.push(`/word/${exactMatch.id}`);
        } else if (searchResults.length > 0) {
          router.push(`/word/${searchResults[0].id}`);
        } else {
          router.push(`/categories?search=${encodeURIComponent(trimmed)}`);
        }
        setSearchFocused(false);
        setMobileMenuOpen(false);
        setSelectedIndex(-1);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (searchQuery) {
        setSearchQuery('');
        setSearchResults([]);
        setTotalMatches(0);
        setSelectedIndex(-1);
      } else {
        setSearchFocused(false);
        setSelectedIndex(-1);
        searchInputRef.current?.blur();
        mobileSearchInputRef.current?.blur();
      }
    }
  };

  const isSkillsActive =
    pathname.startsWith('/dev-english') ||
    pathname.startsWith('/grammar') ||
    pathname.startsWith('/pronunciation') ||
    pathname.startsWith('/reading') ||
    pathname.startsWith('/writing') ||
    pathname.startsWith('/patterns');

  const isPracticeActive =
    pathname.startsWith('/flashcards') ||
    pathname.startsWith('/quiz') ||
    pathname.startsWith('/matching') ||
    pathname.startsWith('/fill-blank') ||
    pathname.startsWith('/context-builder') ||
    pathname.startsWith('/listening') ||
    pathname.startsWith('/chat-room') ||
    pathname.startsWith('/ai-chat');

  const skillItems = [
    {
      href: '/dev-english',
      label: 'Tiếng Anh cho dev',
      desc: 'Nghe dev thật nói, học cụm hay dùng & chat với đồng nghiệp AI',
      icon: CodeXml,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      badge: 'Mới',
      badgeColor: 'bg-emerald-500/20 border-emerald-500/35 text-emerald-300',
    },
    {
      href: '/mind-map',
      label: 'Mind Map Từ vựng',
      desc: 'Khám phá mạng lưới đồng nghĩa, họ từ & gốc từ trực quan',
      icon: Brain,
      color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
      badge: 'Mới',
      badgeColor: 'bg-purple-500/20 border-purple-500/35 text-purple-300',
    },
    {
      href: '/patterns',
      label: 'Mẫu câu & Collocations',
      desc: 'Mẫu câu giao tiếp, Collocations thực chiến & Idioms',
      icon: MessageSquare,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      badge: 'Mới',
      badgeColor: 'bg-amber-500/20 border-amber-500/35 text-amber-300',
    },
    {
      href: '/grammar',
      label: 'Ngữ pháp thực tế',
      desc: 'Cốt lõi thời gian, câu điều kiện & email công sở',
      icon: BookOpen,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      href: '/pronunciation',
      label: 'Phát âm & Ngữ điệu',
      desc: 'Nối âm, biến âm & phản xạ nghe hiểu bản xứ',
      icon: Headphones,
      color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      href: '/reading',
      label: 'Kỹ năng Đọc hiểu',
      desc: 'Quét số liệu, bẫy NOT/TRUE & tốc độ Part 7',
      icon: BookOpenCheck,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      href: '/writing',
      label: 'Soạn thảo Công vụ',
      desc: 'Email đối tác, xử lý khủng hoảng & công văn',
      icon: PenTool,
      color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
  ];

  const practiceItems = [
    {
      href: '/chat-room',
      label: 'Phòng chat AI công sở',
      desc: 'Nhập vai giao tiếp với Sếp, Đồng nghiệp & Nhân viên',
      icon: Bot,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
      badge: 'Mới',
      badgeColor: 'bg-indigo-500/20 border-indigo-500/35 text-indigo-300',
    },
    {
      href: '/flashcards',
      label: 'Flashcard SRS',
      desc: 'Luyện trí nhớ dài hạn theo thuật toán SM-2',
      icon: Sparkles,
      color: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
      badge: safeDueCount > 0 ? `${safeDueCount} cần ôn` : undefined,
      badgeColor: 'bg-pink-500/20 border-pink-500/40 text-pink-400',
    },
    {
      href: '/quiz',
      label: 'Trắc nghiệm phản xạ',
      desc: 'Kiểm tra tốc độ nhận diện từ trong ngữ cảnh',
      icon: Dumbbell,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      href: '/matching',
      label: 'Game Ghép từ vựng',
      desc: 'Thử thách nối từ với định nghĩa bản xứ',
      icon: Puzzle,
      color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      href: '/fill-blank',
      label: 'Điền từ chỗ trống',
      desc: 'Gõ từ từ trí nhớ theo ngữ cảnh câu thực tế',
      icon: BookOpen,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      href: '/listening',
      label: 'Luyện nghe phản xạ',
      desc: 'Nghe phát âm chuẩn bản xứ & nhận diện từ',
      icon: Headphones,
      color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      href: '/context-builder',
      label: 'Ghép câu ngữ cảnh',
      desc: 'Tái tạo trật tự từ & cấu trúc câu thương mại',
      icon: Compass,
      color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 xl:gap-3 flex-nowrap">
          {/* 1. Logo */}
          <Link href="/" className="flex items-center gap-2 group shrink-0">
            <div className="w-8 h-8 xl:w-9 xl:h-9 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-all">
              <Sparkles className="w-4 h-4 fill-white" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-base tracking-tight text-white leading-none">
                TOEIC<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Deep</span>
              </span>
              <span className="text-[9px] text-slate-400 font-semibold tracking-wider uppercase mt-0.5">
                Native Immersion
              </span>
            </div>
          </Link>

          {/* 2. Desktop Navigation (Compact, Organized & Balanced) */}
          <nav className="hidden lg:flex flex-1 items-center justify-center gap-0.5 xl:gap-1 whitespace-nowrap">
            {/* Từ vựng (Vocab) */}
            <Link
              href="/categories"
              data-tour="vocabulary-link"
              className={`flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs xl:text-[13px] font-semibold transition-all ${
                pathname.startsWith('/categories') || pathname.startsWith('/word')
                  ? 'text-indigo-400 bg-indigo-500/10 shadow-sm shadow-indigo-500/5'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
              }`}
            >
              <Layers className="hidden xl:block w-4 h-4 shrink-0" />
              <span>Từ vựng</span>
            </Link>

            {/* Sổ tay cá nhân (Custom Vocab & Patterns) */}
            <Link
              href="/notebook"
              className={`flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs xl:text-[13px] font-semibold transition-all ${
                pathname === '/notebook'
                  ? 'text-indigo-400 bg-indigo-500/10 shadow-sm shadow-indigo-500/5'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
              }`}
            >
              <Bookmark className="hidden xl:block w-4 h-4 shrink-0 text-emerald-400" />
              <span>Sổ tay</span>
              {mounted && customItems && customItems.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {customItems.length}
                </span>
              )}
            </Link>

            {/* Kỹ năng Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => handleMouseEnter('skills')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                type="button"
                className={`flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs xl:text-[13px] font-semibold transition-all ${
                  isSkillsActive || activeDropdown === 'skills'
                    ? 'text-indigo-400 bg-indigo-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                }`}
              >
                <BookOpen className="hidden xl:block w-4 h-4 shrink-0" />
                <span>Kỹ năng</span>
                <ChevronDown
                  className={`w-3 h-3 xl:w-3.5 xl:h-3.5 transition-transform duration-200 ${
                    activeDropdown === 'skills' ? 'rotate-180 text-indigo-400' : 'text-slate-400'
                  }`}
                />
              </button>

              {activeDropdown === 'skills' && (
                <div className="absolute top-full left-0 mt-1 w-80 sm:w-88 rounded-2xl bg-slate-900/98 border border-slate-800 shadow-2xl p-2.5 z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 max-h-[calc(100vh-5rem)] overflow-y-auto">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 mb-1 border-b border-slate-800/60 pb-1.5">
                    Kỹ Năng & Mẫu Câu Thực Chiến
                  </div>
                  <div className="space-y-1">
                    {skillItems.map((item) => {
                      const Icon = item.icon;
                      const active = pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-start gap-3 p-2 rounded-xl transition-all ${
                            active
                              ? 'bg-indigo-500/10 text-indigo-300'
                              : 'hover:bg-slate-800/70 text-slate-200'
                          }`}
                        >
                          <div className={`p-2 rounded-lg border shrink-0 mt-0.5 ${item.color}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="space-y-0.5 min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold">{item.label}</span>
                              {item.badge && (
                                <span
                                  className={`text-[9px] px-1.5 py-0.2 rounded font-bold border ${item.badgeColor || 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'}`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 leading-snug">
                              {item.desc}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Luyện tập Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => handleMouseEnter('practice')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                type="button"
                className={`flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs xl:text-[13px] font-semibold transition-all relative ${
                  isPracticeActive || activeDropdown === 'practice'
                    ? 'text-indigo-400 bg-indigo-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                }`}
              >
                <Zap className="hidden xl:block w-4 h-4 shrink-0 text-amber-400" />
                <span>Luyện tập</span>
                {safeDueCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse" />
                )}
                <ChevronDown
                  className={`w-3 h-3 xl:w-3.5 xl:h-3.5 transition-transform duration-200 ${
                    activeDropdown === 'practice' ? 'rotate-180 text-indigo-400' : 'text-slate-400'
                  }`}
                />
              </button>

              {activeDropdown === 'practice' && (
                <div className="absolute top-full left-0 mt-1 w-80 sm:w-88 rounded-2xl bg-slate-900/98 border border-slate-800 shadow-2xl p-2.5 z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 max-h-[calc(100vh-5rem)] overflow-y-auto">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 mb-1 border-b border-slate-800/60 pb-1.5">
                    Chế Độ Rèn Luyện
                  </div>
                  <div className="space-y-1">
                    {practiceItems.map((item) => {
                      const Icon = item.icon;
                      const active = pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-start gap-3 p-2 rounded-xl transition-all ${
                            active
                              ? 'bg-indigo-500/10 text-indigo-300'
                              : 'hover:bg-slate-800/70 text-slate-200'
                          }`}
                        >
                          <div className={`p-2 rounded-lg border shrink-0 mt-0.5 ${item.color}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="space-y-0.5 min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-100">{item.label}</span>
                              {item.badge && (
                                <span
                                  className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold border shrink-0 whitespace-nowrap ${
                                    item.badgeColor || 'bg-pink-500/20 border-pink-500/40 text-pink-400'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 leading-snug">
                              {item.desc}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Thi thử (Mock Test) - Highlighted */}
            <Link
              href="/mock-test"
              data-tour="mock-test-link"
              className={`flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs xl:text-[13px] font-semibold transition-all ${
                pathname.startsWith('/mock-test')
                  ? 'text-indigo-400 bg-indigo-500/10'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
              }`}
            >
              <FileText className="hidden xl:block w-4 h-4 shrink-0 text-indigo-400" />
              <span>Thi thử</span>
              <span className="hidden xl:inline-flex text-[9px] font-extrabold px-1 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                ETS
              </span>
            </Link>

            {/* Tiến độ (Stats) */}
            <Link
              href="/dashboard"
              className={`flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs xl:text-[13px] font-semibold transition-all ${
                pathname === '/dashboard'
                  ? 'text-indigo-400 bg-indigo-500/10'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
              }`}
            >
              <Trophy className="hidden xl:block w-4 h-4 shrink-0" />
              <span>Tiến độ</span>
            </Link>
          </nav>

          {/* 3. Search & User Profile Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 xl:gap-2 ml-auto lg:ml-0 shrink-0 whitespace-nowrap">
            {/* Search Trigger + Floating Popover (never overlaps nav links) */}
            <div ref={searchContainerRef} className="relative hidden md:block shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSearchFocused((prev) => {
                    const next = !prev;
                    if (next) {
                      setTimeout(() => {
                        searchInputRef.current?.focus();
                        searchInputRef.current?.select();
                      }, 20);
                    }
                    return next;
                  });
                }}
                aria-label="Tìm kiếm từ vựng"
                aria-expanded={searchFocused}
                title={`Tìm kiếm từ vựng (${isMac ? '⌘K' : 'Ctrl+K'} hoặc /)`}
                className={`flex items-center gap-2 h-8 px-2.5 xl:px-3 rounded-lg border text-xs transition-all cursor-pointer ${
                  searchFocused
                    ? 'bg-indigo-500/10 border-indigo-500/50 text-indigo-300'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline lg:hidden xl:inline max-w-[84px] truncate">
                  {searchQuery.trim() ? searchQuery : 'Tìm từ...'}
                </span>
                <kbd className="hidden md:inline-flex lg:hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-medium font-mono text-slate-400 bg-slate-800/90 border border-slate-700/70 rounded select-none">
                  {isMac ? '⌘K' : 'Ctrl K'}
                </kbd>
              </button>

              {/* Search Popover */}
              {searchFocused && (
                <div className="absolute top-full right-0 mt-2 w-[22rem] sm:w-[26rem] md:w-[28rem] max-w-[calc(100vw-2rem)] bg-slate-900/98 border border-slate-700/80 rounded-2xl shadow-2xl p-2.5 z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 whitespace-normal">
                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      autoFocus
                      placeholder="Nhập từ vựng, nghĩa hoặc gốc từ..."
                      value={searchQuery}
                      onChange={(e) => handleSearch(e.target.value)}
                      onKeyDown={handleSearchKeyDown}
                      className="w-full h-9 bg-slate-950/90 border border-slate-700/80 rounded-xl pl-9 pr-8 py-1.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSearchResults([]);
                          setTotalMatches(0);
                          setSelectedIndex(-1);
                          searchInputRef.current?.focus();
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5"
                        title="Xóa tìm kiếm (Esc)"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <kbd className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-medium font-mono text-slate-400 bg-slate-800/90 border border-slate-700/70 rounded select-none pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                        esc
                      </kbd>
                    )}
                  </div>

                  {searchQuery.trim() ? (
                    <>
                      <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-semibold text-slate-400 border-b border-slate-800/80 mb-1.5">
                        <span>Kết quả tìm kiếm ({totalMatches} từ)</span>
                        <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-400 font-normal">
                          <span className="flex items-center gap-0.5">
                            <kbd className="px-1 py-0.2 rounded bg-slate-800 text-[9px] font-mono border border-slate-700 text-slate-300">↑↓</kbd> Chọn
                          </span>
                          <span className="flex items-center gap-0.5">
                            <kbd className="px-1 py-0.2 rounded bg-slate-800 text-[9px] font-mono border border-slate-700 text-slate-300">↵</kbd> Mở
                          </span>
                          <span className="flex items-center gap-0.5">
                            <kbd className="px-1 py-0.2 rounded bg-slate-800 text-[9px] font-mono border border-slate-700 text-slate-300">esc</kbd> Đóng
                          </span>
                        </div>
                      </div>

                      {searchResults.length > 0 ? (
                        <div
                          ref={resultsListRef}
                          className="max-h-[min(22rem,calc(100vh-11rem))] overflow-y-auto divide-y divide-slate-800/60 pr-1 space-y-0.5"
                        >
                          {searchResults.map((word, idx) => {
                            const levelInfo = LEVEL_CONFIG[word.level];
                            const isSelected = selectedIndex === idx;
                            return (
                              <Link
                                key={word.id}
                                href={`/word/${word.id}`}
                                onClick={() => {
                                  setSearchFocused(false);
                                  setSearchQuery('');
                                  setSelectedIndex(-1);
                                }}
                                className={`flex items-start justify-between gap-3 p-2.5 rounded-xl transition-all group pt-2 pb-2 ${
                                  isSelected
                                    ? 'bg-indigo-600/25 ring-1 ring-indigo-500/60 shadow-sm'
                                    : 'hover:bg-slate-800/80'
                                }`}
                              >
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span
                                      className={`font-bold text-xs sm:text-sm transition-colors ${
                                        isSelected ? 'text-indigo-300' : 'text-slate-100 group-hover:text-indigo-400'
                                      }`}
                                    >
                                      {word.word}
                                    </span>
                                    {word.partOfSpeech && word.partOfSpeech.length > 0 && (
                                      <span className="text-[10px] font-medium text-slate-400 bg-slate-800/80 px-1.5 py-0.2 rounded border border-slate-700/60">
                                        {word.partOfSpeech.join(', ')}
                                      </span>
                                    )}
                                    {levelInfo && (
                                      <span
                                        className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${levelInfo.badgeClass}`}
                                      >
                                        {levelInfo.shortLabel}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] sm:text-xs text-slate-300 line-clamp-2 leading-relaxed">
                                    {word.deepMeaning?.coreConcept || 'Không có mô tả'}
                                  </p>
                                </div>

                                <div className="flex flex-col items-end gap-1.5 shrink-0 pt-0.5">
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-700/70 whitespace-nowrap">
                                    {word.pronunciation.ipa}
                                  </span>
                                  {isSelected && (
                                    <span className="flex items-center gap-0.5 text-[10px] font-medium text-indigo-300 bg-indigo-500/20 px-1.5 py-0.5 rounded border border-indigo-500/40 animate-in fade-in">
                                      <span>Mở</span>
                                      <kbd className="font-mono text-[9px]">↵</kbd>
                                    </span>
                                  )}
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">
                          Không tìm thấy từ vựng nào khớp với &ldquo;{searchQuery}&rdquo;
                        </div>
                      )}

                      {totalMatches > 0 && (
                        <div className="pt-2 border-t border-slate-800/80 mt-1.5">
                          <Link
                            href={`/categories?search=${encodeURIComponent(searchQuery.trim())}`}
                            onClick={() => {
                              setSearchFocused(false);
                              setSearchQuery('');
                              setSelectedIndex(-1);
                            }}
                            className={`flex items-center justify-center gap-2 w-full p-2 rounded-xl text-xs font-semibold border transition-all text-center ${
                              selectedIndex === searchResults.length
                                ? 'bg-indigo-600 text-white border-indigo-500 ring-2 ring-indigo-400/50 shadow-md'
                                : 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 border-indigo-500/20'
                            }`}
                          >
                            <span>Xem tất cả {totalMatches} từ trong Kho từ vựng</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                            {selectedIndex === searchResults.length && (
                              <kbd className="font-mono text-[9px] bg-indigo-700 px-1.5 py-0.5 rounded border border-indigo-400">↵</kbd>
                            )}
                          </Link>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="px-2 py-2.5 text-xs text-slate-400 flex items-center justify-between gap-2">
                      <span>Gõ từ khóa để tra nhanh trong 3.600+ từ TOEIC</span>
                      <span className="text-[10px] text-slate-500 shrink-0">Phím tắt: {isMac ? '⌘K' : 'Ctrl+K'} hoặc /</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Streak Pill */}
            <div
              data-tour="streak-display"
              className="flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/25 text-amber-400 text-xs font-semibold shadow-sm shadow-amber-500/5 hover:border-amber-500/40 transition-colors shrink-0 whitespace-nowrap"
              title="Chuỗi ngày học liên tục"
            >
              <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-400 animate-pulse shrink-0" />
              <span suppressHydrationWarning>
                {streak}
                <span className="lg:hidden xl:inline"> ngày</span>
              </span>
            </div>

            {/* Focus Timer Quick Toggle */}
            <FocusTimerQuickToggle variant="navbar" />

            {/* Settings Link */}
            <Link
              href="/settings"
              aria-label="Cài đặt hệ thống"
              title="Cài đặt & Tùy biến"
              className={`hidden sm:inline-flex p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-all ${
                pathname === '/settings' ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' : ''
              }`}
            >
              <Settings className="w-4 h-4" />
            </Link>

            {/* Auth Button */}
            <AuthButton />

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle mobile menu"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 lg:hidden"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* 4. Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-800/90 bg-slate-950/95 backdrop-blur-xl px-4 py-4 space-y-4 max-h-[85vh] overflow-y-auto">
          {/* Mobile Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={mobileSearchInputRef}
              type="text"
              placeholder="Tìm kiếm từ vựng... (Esc để đóng)"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setTotalMatches(0);
                  setSelectedIndex(-1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5"
                title="Xóa tìm kiếm (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {searchQuery.trim() && (
              <div className="mt-2 bg-slate-900 border border-slate-800 rounded-xl p-2 space-y-1">
                <div className="flex items-center justify-between px-1.5 py-1 text-[11px] font-semibold text-slate-400 border-b border-slate-800/80 mb-1">
                  <span>Kết quả ({totalMatches} từ)</span>
                </div>
                {searchResults.length > 0 ? (
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/60 pr-1">
                    {searchResults.map((word) => {
                      const levelInfo = LEVEL_CONFIG[word.level];
                      return (
                        <Link
                          key={word.id}
                          href={`/word/${word.id}`}
                          onClick={() => {
                            setMobileMenuOpen(false);
                            setSearchQuery('');
                          }}
                          className="flex items-start justify-between gap-2 p-2 rounded-lg hover:bg-slate-800/80 transition-colors"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-white">{word.word}</span>
                              {levelInfo && (
                                <span
                                  className={`text-[9px] font-semibold px-1 py-0.2 rounded border ${levelInfo.badgeClass}`}
                                >
                                  {levelInfo.shortLabel}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 line-clamp-1">
                              {word.deepMeaning?.coreConcept || ''}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0 bg-slate-800/90 px-1.5 py-0.5 rounded border border-slate-700/60">
                            {word.pronunciation.ipa}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3 text-center text-xs text-slate-400">
                    Không tìm thấy từ vựng nào khớp với &ldquo;{searchQuery}&rdquo;
                  </div>
                )}

                {totalMatches > 0 && (
                  <Link
                    href={`/categories?search=${encodeURIComponent(searchQuery.trim())}`}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex items-center justify-center gap-1.5 w-full p-2 mt-1 rounded-lg bg-indigo-500/10 text-indigo-400 text-xs font-semibold border border-indigo-500/20 text-center"
                  >
                    <span>Xem tất cả {totalMatches} kết quả</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Section: Cốt lõi */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2">
              Trọng tâm
            </div>
            <Link
              href="/categories"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900"
            >
              <Layers className="w-4 h-4 text-indigo-400" />
              <span>Kho từ vựng bản xứ</span>
            </Link>
            <Link
              href="/notebook"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900"
            >
              <div className="flex items-center gap-3">
                <Bookmark className="w-4 h-4 text-emerald-400" />
                <span>Sổ tay Từ vựng & Mẫu câu</span>
              </div>
              {customItems && customItems.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                  {customItems.length}
                </span>
              )}
            </Link>
            <Link
              href="/mock-test"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900"
            >
              <div className="flex items-center gap-3">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Thi thử Mock Test</span>
              </div>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                ETS 100%
              </span>
            </Link>
            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Bảng phân tích tiến độ</span>
            </Link>
          </div>

          {/* Section: Kỹ năng */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2">
              Kỹ năng & Mẫu câu Thực chiến
            </div>
            {skillItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-start gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900 transition-colors"
                >
                  <div className={`p-1.5 rounded-lg border shrink-0 mt-0.5 ${item.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-200">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded font-bold border ${item.badgeColor || 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'}`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug">{item.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Section: Luyện tập */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2">
              Chế độ Rèn luyện
            </div>
            {practiceItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-start gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900 transition-colors"
                >
                  <div className={`p-1.5 rounded-lg border shrink-0 mt-0.5 ${item.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-200">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold border shrink-0 whitespace-nowrap ${
                            item.badgeColor || 'bg-pink-500/20 text-pink-400'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug">{item.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Section: Cài đặt & Giao diện */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2">
              Hệ thống & Tùy biến
            </div>
            <FocusTimerQuickToggle variant="drawer" />
            <Link
              href="/settings"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-900"
            >
              <Settings className="w-4 h-4 text-indigo-400" />
              <span>Cài đặt & Tùy biến</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
