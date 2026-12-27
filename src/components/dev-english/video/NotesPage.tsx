'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { Choice } from '../ui';
import { NoteList } from './NoteList';

const FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'phrase', label: 'Từ và cụm' },
  { id: 'grammar', label: 'Ngữ pháp' },
] as const;

/** Everything saved from videos, newest first. */
export function NotesPage() {
  const mounted = useMounted();
  const { progress } = useDevEnglishProgress();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const notes = Object.values(progress.notes)
    .filter(({ kind }) => filter === 'all' || kind === filter)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <Link href="/dev-english/videos" className="inline-flex items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" /> Video cho dev
        </Link>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">Sổ ghi từ video</h1>
          <p className="text-base leading-relaxed text-slate-300">
            Các mục này được trộn vào{' '}
            <Link href="/dev-english/review" className="font-medium text-indigo-400 underline">thẻ ôn hằng ngày</Link>, giãn dần khi bạn nhớ.
          </p>
        </div>
      </header>
      {!mounted ? (
        <div className="min-h-64" aria-busy="true" />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(({ id, label }) => (
              <Choice key={id} selected={filter === id} onClick={() => setFilter(id)}>{label}</Choice>
            ))}
          </div>
          {notes.length ? <NoteList notes={notes} /> : <p className="text-base text-slate-400">Chưa có mục nào.</p>}
        </>
      )}
    </div>
  );
}
