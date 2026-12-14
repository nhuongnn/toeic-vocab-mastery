'use client';

import React, { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { DevItem } from '@/types/dev-english';
import { devItems, getDevItem } from '@/data/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { splitCardId } from '@/lib/dev-english/progress';
import { splitExample } from '@/lib/dev-english/text';
import { GapPrompt } from './GapPrompt';
import { Panel, PrimaryButton, SecondaryButton, Verdict } from './ui';

interface Props {
  /** Fixed when the review starts, so grading a card does not reshuffle the rest. */
  cardIds: string[];
  onGrade: (cardId: string, correct: boolean) => void;
  onDone: () => void;
  doneLabel: string;
}

export function ReviewCards({ cardIds, onGrade, onDone, doneLabel }: Props) {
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
  const { itemId, skill } = splitCardId(id);
  const item = getDevItem(itemId);
  if (!item) return null;

  const answer = (correct: boolean) => {
    onGrade(id, correct);
    if (correct) setCorrectCount((count) => count + 1);
  };
  const shared = { item, onAnswer: answer, onNext: () => setIndex(index + 1), nextLabel: 'Thẻ tiếp' };

  return (
    <Panel className="space-y-4">
      <p className="text-sm text-slate-400">
        Thẻ {index + 1}/{cardIds.length}: {skill === 'listen' ? 'nghe rồi chọn nghĩa' : 'gõ tiếng Anh'}
      </p>
      {skill === 'listen' ? <ListenPrompt key={id} {...shared} /> : <GapPrompt key={id} {...shared} />}
    </Panel>
  );
}

/** Stable order per item, so options do not move between renders. */
function hash(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0;
  return value;
}

function getOptions(item: DevItem): DevItem[] {
  const others = devItems
    .filter((other) => other.id !== item.id)
    .sort((a, b) => hash(item.id + a.id) - hash(item.id + b.id))
    .slice(0, 3);
  return [item, ...others].sort((a, b) => hash(`${b.id}${item.id}`) - hash(`${a.id}${item.id}`));
}

function ListenPrompt({
  item,
  onAnswer,
  onNext,
  nextLabel,
}: {
  item: DevItem;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
  nextLabel: string;
}) {
  const { speak, stop } = useSpeech();
  const [chosen, setChosen] = useState<string | null>(null);
  const { full, before, target, after } = splitExample(item.example);
  const options = getOptions(item);

  useEffect(() => {
    speak(full, 'en-US', 1);
    return stop;
  }, [full, speak, stop]);

  return (
    <div className="space-y-4">
      <SecondaryButton onClick={() => speak(full, 'en-US', 1)}>
        <Volume2 className="h-4 w-4" /> Nghe lại
      </SecondaryButton>
      <p className="text-sm text-slate-300">Trong câu vừa nghe có cụm nào mang nghĩa sau đây?</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const isAnswer = option.id === item.id;
          const tone =
            chosen === null
              ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              : isAnswer
                ? 'border-emerald-500/50 bg-emerald-950/40 text-slate-100'
                : option.id === chosen
                  ? 'border-rose-500/50 bg-rose-950/40 text-slate-100'
                  : 'border-slate-800 bg-slate-900 text-slate-500';
          return (
            <button
              key={option.id}
              type="button"
              disabled={chosen !== null}
              onClick={() => {
                setChosen(option.id);
                onAnswer(isAnswer);
              }}
              className={`min-h-12 rounded-xl border px-4 py-3 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-indigo-500 ${tone}`}
            >
              {option.meaningVi}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <>
          <Verdict ok={chosen === item.id}>
            <p className="text-base" lang="en">
              {before}
              <strong className="text-indigo-400">{target}</strong>
              {after}
            </p>
            <p className="text-slate-400">{item.exampleVi}</p>
            {item.soundsLikeVi && <p className="mt-2">{item.soundsLikeVi}</p>}
          </Verdict>
          <PrimaryButton autoFocus onClick={onNext}>
            {nextLabel}
          </PrimaryButton>
        </>
      )}
    </div>
  );
}
