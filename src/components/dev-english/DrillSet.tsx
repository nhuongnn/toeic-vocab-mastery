'use client';

import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { GrammarDrill, GrammarLesson } from '@/types/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { sameWords, solveDrill } from '@/lib/dev-english/text';
import { BlankSentence } from './BlankSentence';
import { KeyHints, Panel, PrimaryButton, SecondaryButton, StepTitle, Verdict } from './ui';
import { useShortcuts } from './useShortcuts';

interface Props {
  lesson: GrammarLesson;
  /** Last answer to each sentence, by id. */
  answered: Record<string, boolean>;
  onAnswer: (drillId: string, correct: boolean) => void;
  /** Shown under the score when every sentence is done. */
  children: React.ReactNode;
}

/** The rule, its examples, then one sentence at a time. Wrong ones can be repeated at the end. */
export function DrillSet({ lesson, answered, onAnswer, children }: Props) {
  const [queue, setQueue] = useState(() => lesson.drills.filter((drill) => answered[drill.id] === undefined));
  const [index, setIndex] = useState(0);
  const wrong = lesson.drills.filter((drill) => answered[drill.id] === false);
  const drill = queue[index];

  return (
    <div className="space-y-5">
      <StepTitle title={lesson.titleVi} />
      <Panel className="space-y-4">
        <p className="text-base leading-relaxed text-slate-200">{lesson.ruleVi}</p>
        <ul className="space-y-2">
          {lesson.examples.map((example) => (
            <li key={example.en} className="text-sm">
              <span className="text-base text-slate-100" lang="en">
                {example.en}
              </span>
              <span className="block text-slate-400">{example.vi}</span>
            </li>
          ))}
        </ul>
      </Panel>
      {drill ? (
        <Drill
          key={`${drill.id}-${queue.length}`}
          drill={drill}
          label={`Câu ${index + 1}/${queue.length}`}
          autoFocus={index > 0}
          onAnswer={(ok) => onAnswer(drill.id, ok)}
          onNext={() => setIndex(index + 1)}
        />
      ) : (
        <Panel className="space-y-4">
          <p className="text-base text-slate-200">
            Đúng {lesson.drills.length - wrong.length}/{lesson.drills.length} câu.
          </p>
          <div className="flex flex-wrap gap-3">
            <SecondaryButton
              onClick={() => {
                setQueue(wrong.length > 0 ? wrong : lesson.drills);
                setIndex(0);
              }}
            >
              {wrong.length > 0 ? `Làm lại ${wrong.length} câu sai` : 'Làm lại từ đầu'}
            </SecondaryButton>
            {children}
          </div>
        </Panel>
      )}
    </div>
  );
}

function Drill({
  drill,
  label,
  autoFocus,
  onAnswer,
  onNext,
}: {
  drill: GrammarDrill;
  label: string;
  autoFocus: boolean;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
}) {
  const { speak } = useSpeech();
  const [values, setValues] = useState(() => drill.blanks.map(() => ''));
  const [results, setResults] = useState<boolean[] | null>(null);
  const solution = solveDrill(drill);

  const submit = () => {
    const checked = drill.blanks.map((accepted, at) => accepted.some((answer) => sameWords(answer, values[at])));
    setResults(checked);
    onAnswer(checked.every(Boolean));
  };

  useShortcuts({
    listen: results !== null && (() => speak(solution, 'en-US', 1)),
    next: results !== null && onNext,
  });

  return (
    <Panel className="space-y-4">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="text-base text-slate-300">{drill.cueVi}</p>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <BlankSentence
          parts={drill.sentence.split('___')}
          values={values}
          onChange={setValues}
          results={results}
          autoFocus={autoFocus}
          widths={drill.blanks.map(([answer]) => Math.max(14, answer.length + 4))}
        />
        {results === null && (
          <PrimaryButton type="submit" disabled={values.some((value) => !value.trim())}>
            Kiểm tra
          </PrimaryButton>
        )}
      </form>
      {results !== null && (
        <>
          <Verdict ok={results.every(Boolean)}>
            <p className="text-base" lang="en">
              {solution}
            </p>
            <p className="mt-1 text-slate-400">{drill.whyVi}</p>
          </Verdict>
          <div className="flex flex-wrap gap-3">
            <SecondaryButton onClick={() => speak(solution, 'en-US', 1)}>
              <Volume2 className="h-4 w-4" /> Nghe câu
            </SecondaryButton>
            <PrimaryButton autoFocus onClick={onNext}>
              Tiếp
            </PrimaryButton>
          </div>
          <KeyHints
            hints={[
              ['Ctrl', 'nghe câu'],
              ['Enter', 'câu tiếp'],
            ]}
          />
        </>
      )}
    </Panel>
  );
}
