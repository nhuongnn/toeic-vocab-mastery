'use client';

import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { DevItem } from '@/types/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { checkTypedItem, splitExample } from '@/lib/dev-english/text';
import { KeyHints, PrimaryButton, SecondaryButton, Verdict, inputClass, typingProps } from './ui';
import { useShortcuts } from './useShortcuts';

interface Props {
  item: DevItem;
  /** Called once, with the first answer. */
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
  nextLabel: string;
}

/** Vietnamese sentence on top, English sentence with a gap below, the learner types the gap. */
export function GapPrompt({ item, onAnswer, onNext, nextLabel }: Props) {
  const { speak } = useSpeech();
  const [text, setText] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const { full, before, target, after } = splitExample(item.example);

  const submit = (answer: string) => {
    const correct = answer.trim() !== '' && checkTypedItem(item, answer);
    setResult(correct);
    onAnswer(correct);
    speak(full, 'en-US', 1);
  };

  // Before the answer, hearing the sentence would give the phrase away.
  useShortcuts({
    listen: result !== null && (() => speak(full, 'en-US', 1)),
    next: result !== null && onNext,
  });

  return (
    <div className="space-y-4">
      <p className="text-base text-slate-300">{item.exampleVi}</p>
      <p className="text-lg leading-relaxed text-slate-100" lang="en">
        {before}
        {result === null ? (
          <span aria-label="chỗ trống" className="inline-block w-28 border-b-2 border-slate-500 align-baseline">&nbsp;</span>
        ) : (
          <strong className="text-indigo-400">{target}</strong>
        )}
        {after}
      </p>

      {result === null ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit(text);
          }}
        >
          <input
            {...typingProps}
            autoFocus
            aria-label="Gõ phần còn thiếu"
            placeholder="Gõ phần còn thiếu"
            className={inputClass}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" disabled={!text.trim()}>
              Kiểm tra
            </PrimaryButton>
            <SecondaryButton onClick={() => submit('')}>Không nhớ</SecondaryButton>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <Verdict ok={result}>
            {result ? (
              <p className="font-medium">Đúng rồi.</p>
            ) : (
              <p>
                Đáp án: <strong lang="en">{target}</strong>
                {text.trim() && (
                  <>
                    . Bạn gõ: <span lang="en">{text}</span>
                  </>
                )}
              </p>
            )}
            <p className="mt-1 text-slate-400">{item.useWhenVi}</p>
            {item.soundsLikeVi && <p className="mt-1 text-slate-400">{item.soundsLikeVi}</p>}
          </Verdict>
          <div className="flex flex-wrap gap-3">
            <SecondaryButton onClick={() => speak(full, 'en-US', 1)}>
              <Volume2 className="h-4 w-4" /> Nghe câu
            </SecondaryButton>
            <PrimaryButton autoFocus onClick={onNext}>
              {nextLabel}
            </PrimaryButton>
          </div>
          <KeyHints
            hints={[
              ['Ctrl', 'nghe lại câu'],
              ['Enter', nextLabel.toLowerCase()],
            ]}
          />
        </div>
      )}
    </div>
  );
}
