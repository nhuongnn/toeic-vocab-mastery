'use client';

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Menu, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { findDueCards } from '@/lib/dev-english/video/notes';
import { useSyncStatus } from './SyncProgress';

export type SectionId = 'home' | 'review' | 'videos' | 'podcasts' | 'notes' | 'blogs' | 'lexicon' | 'phrases' | 'mistakes' | 'progress';

/** What belongs together sits together: every day, videos and podcasts, reading, extra practice, the learner's own data. */
const GROUPS: { id: SectionId; href: string; label: string }[][] = [
  [
    { id: 'home', href: '/dev-english', label: 'Bài học' },
    { id: 'review', href: '/dev-english/review', label: 'Ôn thẻ' },
  ],
  [
    { id: 'videos', href: '/dev-english/videos', label: 'Video' },
    { id: 'podcasts', href: '/dev-english/podcasts', label: 'Podcast' },
    { id: 'notes', href: '/dev-english/notes', label: 'Sổ ghi từ video, podcast' },
  ],
  [{ id: 'blogs', href: '/dev-english/blogs', label: 'Blog kỹ thuật' }],
  [
    { id: 'lexicon', href: '/dev-english/lexicon', label: 'Hay gặp trong video, blog' },
    { id: 'phrases', href: '/dev-english/phrases', label: 'Cụm từ' },
    { id: 'mistakes', href: '/dev-english/mistakes', label: 'Lỗi hay gặp' },
  ],
  [{ id: 'progress', href: '/dev-english/progress', label: 'Tiến độ' }],
];

const HOME = { href: '/dev-english', label: 'Tiếng Anh cho dev' };

/** Top line of every Dev English page: the way back, or the title given as children, and the closed menu. */
export function SectionBar({
  current,
  back = HOME,
  children,
}: {
  /** Left out on pages the menu does not list, such as a session. */
  current?: SectionId;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      {children ?? (
        <Link href={back.href} className="inline-flex min-w-0 items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4 shrink-0" /> {back.label}
        </Link>
      )}
      <SectionMenu current={current} />
    </div>
  );
}

function SectionMenu({ current }: { current?: SectionId }) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Pages stay mounted after leaving, and must not come back with the menu open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const Icon = isOpen ? X : Menu;
  return (
    <div
      ref={rootRef}
      className="relative shrink-0"
      onBlur={(event) => {
        // Tab went past the last entry. A click on empty space has no next element and is handled above.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 text-sm font-medium text-slate-300 transition-colors hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 pointer-coarse:h-10"
      >
        <Icon aria-hidden="true" className="h-4 w-4" /> Menu
      </button>
      <nav
        id={panelId}
        aria-label="Các mục của Tiếng Anh cho dev"
        hidden={!isOpen}
        className="absolute right-0 top-full z-30 mt-2 w-64 divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900 px-1.5 shadow-xl"
      >
        {isOpen && <Entries current={current} onPick={() => setIsOpen(false)} />}
      </nav>
    </div>
  );
}

function Entries({ current, onPick }: { current?: SectionId; onPick: () => void }) {
  const mounted = useMounted();
  const { progress } = useDevEnglishProgress();
  const { user, isConfigured } = useAuth();
  const { state } = useSyncStatus();
  const due = mounted ? findDueCards(progress).length : 0;
  const saved = mounted ? Object.keys(progress.notes).length : 0;
  const details: Partial<Record<SectionId, string | false>> = {
    review: due > 0 && `${due} thẻ`,
    notes: saved > 0 && `${saved} mục`,
    progress: isConfigured && (!user ? 'Chưa đăng nhập' : state === 'error' && 'Chưa đồng bộ'),
  };
  return GROUPS.map((entries) => (
    <ul key={entries[0].id} className="py-1.5">
      {entries.map(({ id, href, label }) => (
        <li key={id}>
          <Link
            href={href}
            aria-current={id === current ? 'page' : undefined}
            onClick={onPick}
            className={`flex min-h-10 items-center justify-between gap-3 rounded-lg px-3 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 ${
              id === current ? 'bg-indigo-500/15 font-semibold text-indigo-400' : 'font-medium text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            {label}
            {details[id] && <span className="text-xs font-normal tabular-nums text-slate-400">{details[id]}</span>}
          </Link>
        </li>
      ))}
    </ul>
  ));
}
