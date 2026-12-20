'use client';

import React, { useState } from 'react';
import type { DevItem, DevSession, SessionRecord } from '@/types/dev-english';
import { getDevItem } from '@/data/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { NEW_ITEMS_PER_SESSION } from '@/lib/dev-english/progress';
import { DrillSet } from './DrillSet';
import { GapPrompt } from './GapPrompt';
import { PhraseCard } from './PhraseCard';
import { Panel, PrimaryButton, SecondaryButton, StepTitle } from './ui';

const BATCH_SIZE = 3;

interface Props {
  session: DevSession;
  record: SessionRecord;
  onItemTyped: (itemId: string, correct: boolean) => void;
  onDrillAnswered: (drillId: string, correct: boolean) => void;
  onDone: () => void;
}

export function LearnStep({ session, record, onItemTyped, onDrillAnswered, onDone }: Props) {
  const all = session.itemIds.map(getDevItem).filter((item): item is DevItem => item !== undefined);
  const isOpen = (item: DevItem) => record.typedItems[item.id] === undefined;
  const [extra, setExtra] = useState(false);
  const items = extra ? all : all.slice(0, NEW_ITEMS_PER_SESSION);
  const [part, setPart] = useState<'items' | 'grammar'>(() => (items.some(isOpen) ? 'items' : 'grammar'));
  const left = all.filter(isOpen).length;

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
      {left > 0 && (
        <SecondaryButton
          onClick={() => {
            setExtra(true);
            setPart('items');
          }}
        >
          Học thêm {left} cụm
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
