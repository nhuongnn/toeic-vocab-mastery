'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { DevEnglishProgress, SessionRecord } from '@/types/dev-english';
import { devSessions, getDevItem, getDevSession } from '@/data/dev-english';
import { useDevEnglishProgress, type UpdateDevEnglish } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import {
  MAX_REVIEW_IN_SESSION,
  SESSION_STEPS,
  cardId,
  createSessionRecord,
  dueCardIds,
  getNextSession,
  introduceItems,
  reviewCard,
  splitCardId,
  updateSession,
} from '@/lib/dev-english/progress';
import { ChatStep } from './ChatStep';
import { LearnStep } from './LearnStep';
import { ListeningStep } from './ListeningStep';
import { ReviewCards } from './ReviewCards';
import { WrapStep } from './WrapStep';
import { Panel, PrimaryButton, StepTitle } from './ui';

const STEP_LABELS: Record<(typeof SESSION_STEPS)[number], { label: string; minutes: number }> = {
  review: { label: 'Ôn', minutes: 8 },
  listen: { label: 'Nghe', minutes: 15 },
  learn: { label: 'Từ và ngữ pháp', minutes: 8 },
  chat: { label: 'Chat', minutes: 12 },
  wrap: { label: 'Chốt', minutes: 2 },
};

export function SessionPlayer({ sessionId }: { sessionId: string }) {
  const mounted = useMounted();
  if (!mounted) return <div className="min-h-[70vh]" aria-busy="true" />;
  return <Player sessionId={sessionId} />;
}

function Player({ sessionId }: { sessionId: string }) {
  const { progress, update } = useDevEnglishProgress();
  const [run, setRun] = useState(0);
  const session = getDevSession(sessionId);
  const [emptyRecord] = useState(() => createSessionRecord(new Date(0)));
  if (!session) return null;

  const record = progress.sessions[sessionId] ?? emptyRecord;
  const step = SESSION_STEPS[record.step];
  const change = (make: (record: SessionRecord) => Partial<SessionRecord>) =>
    update((current) => updateSession(current, sessionId, make));
  const goTo = (next: number) => {
    change(() => ({ step: next }));
    window.scrollTo({ top: 0 });
  };
  const finished: Record<(typeof SESSION_STEPS)[number], boolean> = {
    review: record.step > 0,
    listen: record.relisten !== undefined,
    learn: session.grammar.drills.every((drill) => record.drills[drill.id] !== undefined),
    chat: Boolean(record.chatEnded),
    wrap: record.status === 'done',
  };
  const next = () => goTo(Math.min(record.step + 1, SESSION_STEPS.length - 1));

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <Link href="/dev-english" className="inline-flex items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" /> Tiếng Anh cho dev
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">
            Buổi {session.day}: {session.titleVi}
          </h1>
          <p className="text-base leading-relaxed text-slate-400">{session.goalVi}</p>
        </div>
        <nav aria-label="Các bước của buổi học" className="flex gap-1.5 overflow-x-auto pb-1">
          {SESSION_STEPS.map((id, index) => (
            <button
              key={id}
              type="button"
              aria-current={index === record.step ? 'step' : undefined}
              onClick={() => goTo(index)}
              className={`min-w-fit flex-1 border-t-4 px-1 pt-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                index === record.step
                  ? 'border-indigo-500 font-semibold text-slate-100'
                  : finished[id]
                    ? 'border-emerald-500 text-slate-300'
                    : 'border-slate-700 text-slate-500'
              }`}
            >
              <span className="block whitespace-nowrap">{STEP_LABELS[id].label}</span>
              <span className="block whitespace-nowrap font-normal text-slate-500">{STEP_LABELS[id].minutes} phút</span>
            </button>
          ))}
        </nav>
      </header>

      <React.Fragment key={`${step}-${run}`}>
        {step === 'review' && <ReviewStep progress={progress} update={update} onDone={next} />}

        {step === 'listen' && <ListeningStep session={session} record={record} onChange={change} onDone={next} />}

        {step === 'learn' && (
          <LearnStep
            session={session}
            record={record}
            onItemTyped={(itemId, correct) =>
              update((current) => {
                // Everything returns tomorrow; a phrase missed right away also gets shorter gaps after that.
                const known = current.cards[cardId(itemId, 'type')] !== undefined;
                const introduced = introduceItems(current, [itemId]);
                const graded = known || correct ? introduced : reviewCard(introduced, cardId(itemId, 'type'), false);
                return updateSession(graded, sessionId, (saved) => ({
                  typedItems: { ...saved.typedItems, [itemId]: correct },
                }));
              })
            }
            onDrillAnswered={(drillId, correct) =>
              change((saved) => ({ drills: { ...saved.drills, [drillId]: correct } }))
            }
            onDone={next}
          />
        )}

        {step === 'chat' && <ChatStep session={session} record={record} onChange={change} onDone={next} />}

        {step === 'wrap' && (
          <WrapStep
            session={session}
            record={record}
            nextSession={getNextSession(progress, devSessions)}
            onRetyped={(key, correct) => change((saved) => ({ retyped: { ...saved.retyped, [key]: correct } }))}
            onFinish={() => change(() => ({ status: 'done' }))}
            onRestart={() => {
              change(() => createSessionRecord(new Date()));
              setRun(run + 1);
            }}
          />
        )}
      </React.Fragment>
    </div>
  );
}

function ReviewStep({
  progress,
  update,
  onDone,
}: {
  progress: DevEnglishProgress;
  update: UpdateDevEnglish;
  onDone: () => void;
}) {
  const [cardIds] = useState(() =>
    dueCardIds(progress)
      .filter((id) => getDevItem(splitCardId(id).itemId))
      .slice(0, MAX_REVIEW_IN_SESSION)
  );

  if (cardIds.length === 0) {
    return (
      <Panel className="space-y-4">
        <p className="text-base leading-relaxed text-slate-200">
          Hôm nay không có cụm nào đến hạn ôn. Các cụm mới học sẽ quay lại ở đây vào ngày mai.
        </p>
        <PrimaryButton onClick={onDone}>Bắt đầu nghe</PrimaryButton>
      </Panel>
    );
  }
  return (
    <div className="space-y-5">
      <StepTitle title="Ôn lại" note="Nghe ra và gõ được những cụm đã học các buổi trước." />
      <ReviewCards
        cardIds={cardIds}
        onGrade={(id, correct) => update((current) => reviewCard(current, id, correct))}
        onDone={onDone}
        doneLabel="Sang phần nghe"
      />
    </div>
  );
}
