'use client';

import React from 'react';
import { Bookmark } from 'lucide-react';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { findRecord, setLearning } from '@/lib/dev-english/video/notes';
import { IconButton } from './controls';

/** Marks a video or an episode as one the learner is working on. */
export function LearningButton({ id, title, author }: { id: string; title: string; author: string }) {
  const { progress, update } = useDevEnglishProgress();
  const isLearning = Boolean(findRecord(progress, id)?.learning);
  return (
    <IconButton
      label={`Đang học: ${title || id}`}
      title={isLearning ? 'Bỏ đánh dấu đang học' : 'Đánh dấu đang học'}
      aria-pressed={isLearning}
      on={isLearning}
      onClick={() => update((current) => setLearning(current, id, !isLearning, { title, author }))}
    >
      <Bookmark aria-hidden="true" className="h-4 w-4" fill={isLearning ? 'currentColor' : 'none'} />
    </IconButton>
  );
}
