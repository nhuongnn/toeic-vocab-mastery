'use client';

import React, { useState } from 'react';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { findItem } from '@/lib/dev-english/video/notes';
import { getCardItemId } from '@/lib/dev-english/progress';
import { GapPrompt } from './GapPrompt';
import { Panel, PrimaryButton } from './ui';

interface Props {
  /** Fixed when the review starts, so grading a card does not reshuffle the rest. */
  cardIds: string[];
  onGrade: (cardId: string, correct: boolean) => void;
  onDone: () => void;
  doneLabel: string;
}

export function ReviewCards({ cardIds, onGrade, onDone, doneLabel }: Props) {
  const { progress } = useDevEnglishProgress();
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  if (index >= cardIds.length) {
    return (
      <Panel className="space-y-4">
        <p className="text-base text-slate-200">
          Xong. Bạn nhớ {correctCount}/{cardIds.length} thẻ. Thẻ nào chưa nhớ sẽ quay lại vào ngày mai.
        </p>
        <PrimaryButton autoFocus onClick={onDone}>
          {doneLabel}
        </PrimaryButton>
      </Panel>
    );
  }

  const id = cardIds[index];
  const item = findItem(progress, getCardItemId(id));
  if (!item) return null;

  const answer = (correct: boolean) => {
    onGrade(id, correct);
    if (correct) setCorrectCount((count) => count + 1);
  };

  return (
    <Panel className="space-y-4">
      <p className="text-sm text-slate-400">
        Thẻ {index + 1}/{cardIds.length}
      </p>
      <GapPrompt key={id} item={item} onAnswer={answer} onNext={() => setIndex(index + 1)} nextLabel="Thẻ tiếp" />
    </Panel>
  );
}
