'use client';

import React from 'react';
import { Bookmark } from 'lucide-react';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { setLearning } from '@/lib/dev-english/video/notes';

/** Marks a video as one the learner is working on. */
export function LearningButton({ id, title, author, compact = false }: { id: string; title: string; author: string; compact?: boolean }) {
  const { progress, update } = useDevEnglishProgress();
  const isLearning = Boolean(progress.videos[id]?.learning);
  const label = isLearning ? 'Đang học' : 'Đánh dấu đang học';
  return (
    <button
      type="button"
      aria-pressed={isLearning}
      aria-label={compact ? `Đang học: ${title || id}` : undefined}
      title={isLearning ? 'Bỏ đánh dấu đang học' : 'Đánh dấu đang học'}
      onClick={() => update((current) => setLearning(current, id, !isLearning, { title, author }))}
      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
        compact ? 'w-10' : 'border border-slate-700 px-3'
      } ${isLearning ? 'text-indigo-400' : 'text-slate-400'} hover:bg-slate-800 hover:text-slate-200`}
    >
      <Bookmark aria-hidden="true" className="h-4 w-4" fill={isLearning ? 'currentColor' : 'none'} />
      {!compact && label}
    </button>
  );
}
