'use client';

import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { DevItem, DevSession, GrammarDrill, SessionRecord } from '@/types/dev-english';
import { getDevItem } from '@/data/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { sameWords } from '@/lib/dev-english/text';
import { GapPrompt } from './GapPrompt';
import { PhraseCard } from './PhraseCard';
import { Panel, PrimaryButton, SecondaryButton, StepTitle, Verdict, inputClass, typingProps } from './ui';

const BATCH_SIZE = 5;

interface Props {
  session: DevSession;
  record: SessionRecord;
  onItemTyped: (itemId: string, correct: boolean) => void;
  onDrillAnswered: (drillId: string, correct: boolean) => void;
  onDone: () => void;
}

export function LearnStep({ session, record, onItemTyped, onDrillAnswered, onDone }: Props) {
  const items = session.itemIds.map(getDevItem).filter((item): item is DevItem => item !== undefined);
  const [part, setPart] = useState<'items' | 'grammar'>(() =>
    items.some((item) => record.typedItems[item.id] === undefined) ? 'items' : 'grammar'
  );

  if (part === 'items') {
    return <Items items={items} typed={record.typedItems} onTyped={onItemTyped} onDone={() => setPart('grammar')} />;
  }
  return <Grammar session={session} answered={record.drills} onAnswer={onDrillAnswered} onDone={onDone} />;
}

function Items({
  items,
  typed,
  onTyped,
  onDone,
}: {
  items: DevItem[];
  typed: Record<string, boolean>;
  onTyped: (itemId: string, correct: boolean) => void;
  onDone: () => void;
}) {
  const { speak } = useSpeech();
  // Five phrases to read, then the same five to type, so each one is recalled a few minutes later.
  const [position, setPosition] = useState(() => Math.max(0, items.findIndex((item) => typed[item.id] === undefined)));
  const [typing, setTyping] = useState(() => position % BATCH_SIZE !== 0);
  const batchStart = Math.floor(position / BATCH_SIZE) * BATCH_SIZE;
  const batch = items.slice(batchStart, batchStart + BATCH_SIZE);
  const item = items[position];

  if (!typing) {
    return (
      <div className="space-y-5">
        <StepTitle
          title={`Cụm mới ${batchStart + 1}–${batchStart + batch.length} trên ${items.length}`}
          note="Bấm nghe từng câu và đọc nhẩm theo. Ngay sau đó bạn sẽ gõ lại năm cụm này."
        />
        <ul className="space-y-3">
          {batch.map((entry) => (
            <PhraseCard key={entry.id} item={entry} onListen={(sentence) => speak(sentence, 'en-US', 1)} />
          ))}
        </ul>
        <PrimaryButton onClick={() => setTyping(true)}>Che lại và gõ</PrimaryButton>
      </div>
    );
  }

  const isLast = position === items.length - 1;
  return (
    <div className="space-y-5">
      <StepTitle title={`Gõ lại cụm ${position + 1}/${items.length}`} />
      <Panel>
        <GapPrompt
          key={item.id}
          item={item}
          onAnswer={(correct) => onTyped(item.id, correct)}
          nextLabel={isLast ? 'Sang ngữ pháp' : 'Câu tiếp'}
          onNext={() => {
            if (isLast) {
              onDone();
              return;
            }
            const next = position + 1;
            setPosition(next);
            if (next % BATCH_SIZE === 0) setTyping(false);
          }}
        />
      </Panel>
    </div>
  );
}

function Grammar({
  session,
  answered,
  onAnswer,
  onDone,
}: {
  session: DevSession;
  answered: Record<string, boolean>;
  onAnswer: (drillId: string, correct: boolean) => void;
  onDone: () => void;
}) {
  const { grammar } = session;
  const [index, setIndex] = useState(() => {
    const open = grammar.drills.findIndex((drill) => answered[drill.id] === undefined);
    return open === -1 ? grammar.drills.length : open;
  });
  const finished = index >= grammar.drills.length;
  const correct = grammar.drills.filter((drill) => answered[drill.id]).length;

  return (
    <div className="space-y-5">
      <StepTitle title={grammar.titleVi} />
      <Panel className="space-y-4">
        <p className="text-base leading-relaxed text-slate-200">{grammar.ruleVi}</p>
        <ul className="space-y-2">
          {grammar.examples.map((example) => (
            <li key={example.en} className="text-sm">
              <span className="text-base text-slate-100" lang="en">
                {example.en}
              </span>
              <span className="block text-slate-400">{example.vi}</span>
            </li>
          ))}
        </ul>
      </Panel>
      {finished ? (
        <Panel className="space-y-4">
          <p className="text-base text-slate-200">
            Đúng {correct}/{grammar.drills.length} câu. Giờ dùng cấu trúc này trong cuộc chat.
          </p>
          <PrimaryButton onClick={onDone}>Sang chat</PrimaryButton>
        </Panel>
      ) : (
        <Drill
          key={grammar.drills[index].id}
          drill={grammar.drills[index]}
          label={`Câu ${index + 1}/${grammar.drills.length}`}
          onAnswer={(ok) => onAnswer(grammar.drills[index].id, ok)}
          onNext={() => setIndex(index + 1)}
        />
      )}
    </div>
  );
}

function Drill({
  drill,
  label,
  onAnswer,
  onNext,
}: {
  drill: GrammarDrill;
  label: string;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
}) {
  const { speak } = useSpeech();
  const [values, setValues] = useState(() => drill.blanks.map(() => ''));
  const [results, setResults] = useState<boolean[] | null>(null);
  const parts = drill.sentence.split('___');
  const solution = parts
    .map((part, at) => part + (drill.blanks[at]?.[0] ?? ''))
    .join('')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/^./, (first) => first.toUpperCase());

  const submit = () => {
    const checked = drill.blanks.map((accepted, at) => accepted.some((answer) => sameWords(answer, values[at])));
    setResults(checked);
    onAnswer(checked.every(Boolean));
  };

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
        <p className="text-lg leading-loose text-slate-100" lang="en">
          {parts.map((part, at) => (
            <React.Fragment key={at}>
              {part}
              {at < drill.blanks.length && (
                <input
                  {...typingProps}
                  autoFocus={at === 0}
                  aria-label={`Chỗ trống ${at + 1}`}
                  readOnly={results !== null}
                  value={values[at]}
                  onChange={(event) => setValues(values.map((value, k) => (k === at ? event.target.value : value)))}
                  className={`${inputClass} mx-1 inline-block !w-40 !px-3 !py-1.5 ${
                    results === null ? '' : results[at] ? '!border-emerald-500' : '!border-rose-500'
                  }`}
                />
              )}
            </React.Fragment>
          ))}
        </p>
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
        </>
      )}
    </Panel>
  );
}
