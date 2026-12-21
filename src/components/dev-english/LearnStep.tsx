'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { DevItem, DevSession, SessionRecord } from '@/types/dev-english';
import { getDevItem } from '@/data/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { MAX_DUE_FOR_NEW, NEW_ITEMS_PER_SESSION } from '@/lib/dev-english/progress';
import { splitExample } from '@/lib/dev-english/text';
import { DrillSet } from './DrillSet';
import { GapPrompt } from './GapPrompt';
import { PhraseCard } from './PhraseCard';
import { KeyHints, Panel, PrimaryButton, SecondaryButton, StepTitle } from './ui';
import { useShortcuts } from './useShortcuts';

const BATCH_SIZE = 3;

interface Props {
  session: DevSession;
  record: SessionRecord;
  /** Cards waiting for review. Too many of them put new phrases on hold. */
  due: number;
  onItemTyped: (itemId: string, correct: boolean) => void;
  onDrillAnswered: (drillId: string, correct: boolean) => void;
  onDone: () => void;
}

export function LearnStep({ session, record, due, onItemTyped, onDrillAnswered, onDone }: Props) {
  const all = session.itemIds.map(getDevItem).filter((item): item is DevItem => item !== undefined);
  const isOpen = (item: DevItem) => record.typedItems[item.id] === undefined;
  const [extra, setExtra] = useState(false);
  const items = extra ? all : all.slice(0, NEW_ITEMS_PER_SESSION);
  const [part, setPart] = useState<'items' | 'grammar'>(() => (items.some(isOpen) ? 'items' : 'grammar'));
  const isPaused = due > MAX_DUE_FOR_NEW;
  // The session's own phrases come first; the extra ones are offered once those are done.
  const ownLeft = items.filter(isOpen).length;
  const left = ownLeft || all.filter(isOpen).length;

  if (part === 'items' && isPaused) {
    return (
      <div className="space-y-5">
        <StepTitle title="Hôm nay chưa học cụm mới" />
        <Panel className="space-y-4">
          <p className="text-base leading-relaxed text-slate-200">
            Bạn còn {due} thẻ đến hạn. Học thêm lúc này thì thẻ càng dồn, cụm cũ tới lượt ôn quá trễ và dễ quên.
          </p>
          <p className="text-sm leading-relaxed text-slate-400">
            Khi còn {MAX_DUE_FOR_NEW} thẻ trở xuống, {left} cụm của buổi này sẽ mở lại. Bạn vẫn học ngữ pháp và chat như thường.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <PrimaryButton onClick={() => setPart('grammar')}>Sang ngữ pháp</PrimaryButton>
            <Link href="/dev-english/review" className="py-2 text-sm font-medium text-indigo-400 underline">
              Ôn thêm ngay bây giờ
            </Link>
          </div>
        </Panel>
      </div>
    );
  }
  if (part === 'items') {
    return (
      <Items
        key={items.length}
        items={items}
        typed={record.typedItems}
        onTyped={onItemTyped}
        onDone={() => setPart('grammar')}
      />
    );
  }
  return (
    <DrillSet lesson={session.grammar} answered={record.drills} onAnswer={onDrillAnswered}>
      {left > 0 && !isPaused && (
        <SecondaryButton
          onClick={() => {
            if (ownLeft === 0) setExtra(true);
            setPart('items');
          }}
        >
          {ownLeft > 0 ? `Học ${left} cụm mới` : `Học thêm ${left} cụm`}
        </SecondaryButton>
      )}
      <PrimaryButton onClick={onDone}>Sang chat</PrimaryButton>
    </DrillSet>
  );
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
  // Three phrases to read, then the same three to type, so each one is recalled a minute or two later.
  const [position, setPosition] = useState(() => Math.max(0, items.findIndex((item) => typed[item.id] === undefined)));
  const [typing, setTyping] = useState(() => position % BATCH_SIZE !== 0);
  const batchStart = Math.floor(position / BATCH_SIZE) * BATCH_SIZE;
  const batch = items.slice(batchStart, batchStart + BATCH_SIZE);
  const item = items[position];

  // While typing, the keys belong to the prompt.
  useShortcuts(
    typing
      ? {}
      : {
          ...Object.fromEntries(batch.map((entry, at) => [String(at + 1), () => speak(splitExample(entry.example).full, 'en-US', 1)])),
          next: () => setTyping(true),
        }
  );

  if (!typing) {
    return (
      <div className="space-y-5">
        <StepTitle
          title={`Cụm mới ${batchStart + 1}–${batchStart + batch.length} trên ${items.length}`}
          note="Bấm nghe từng câu và đọc nhẩm theo. Ngay sau đó bạn sẽ gõ lại các cụm này."
        />
        <ul className="space-y-3">
          {batch.map((entry) => (
            <PhraseCard key={entry.id} item={entry} onListen={(sentence) => speak(sentence, 'en-US', 1)} />
          ))}
        </ul>
        <PrimaryButton onClick={() => setTyping(true)}>Che lại và gõ</PrimaryButton>
        <KeyHints
          hints={[
            [`1–${batch.length}`, 'nghe từng câu'],
            ['Enter', 'che lại và gõ'],
          ]}
        />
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
