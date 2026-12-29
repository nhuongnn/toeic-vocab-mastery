'use client';

import React from 'react';
import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import type { DevSession } from '@/types/dev-english';
import { devSessions, devWeeks, getSessionLabel } from '@/data/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import {
  MAX_DUE_FOR_NEW,
  SESSION_STEPS,
  getNextSession,
  getOpenSteps,
  updateSession,
} from '@/lib/dev-english/progress';
import { findDueCards } from '@/lib/dev-english/video/notes';
import { SectionBar } from './SectionBar';
import { STEP_LABELS } from './SessionPlayer';
import { Fold, Panel } from './ui';

const LINK_PRIMARY =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

export function DevEnglishHome() {
  const mounted = useMounted();
  const { progress, update } = useDevEnglishProgress();
  const next = getNextSession(progress, devSessions);
  const due = mounted ? findDueCards(progress).length : 0;
  // The week being studied comes first.
  const weeks = [...devWeeks].sort((a, b) => Number(b.week === next?.week) - Number(a.week === next?.week));
  const started = next ? progress.sessions[next.id] !== undefined : false;
  // Steps skipped in a finished session, or added to it later.
  const openSteps = devSessions.flatMap((session) => {
    const record = mounted ? progress.sessions[session.id] : undefined;
    return record?.status === 'done' ? getOpenSteps(session, record).map((step) => ({ session, step })) : [];
  });
  const [todo] = openSteps;
  const openStep = ({ session, step }: (typeof openSteps)[number]) =>
    update((current) => updateSession(current, session.id, () => ({ step: SESSION_STEPS.indexOf(step) })));
  const renderSessions = (sessions: DevSession[]) => (
    <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      {sessions.map((session) => {
        const record = mounted ? progress.sessions[session.id] : undefined;
        const open = record?.status === 'done' ? getOpenSteps(session, record) : [];
        const finished = record?.status === 'done' && open.length === 0;
        const isNext = mounted && session.id === next?.id;
        const detail =
          record && record.status !== 'done' && record.step > 0
            ? `Đang ở bước ${record.step + 1}/${SESSION_STEPS.length}`
            : open.length > 0
              ? `Còn thiếu: ${open.map((step) => STEP_LABELS[step].label).join(', ')}`
              : null;
        return (
          <li key={session.id}>
            <Link
              href={`/dev-english/session/${session.id}`}
              className="flex min-h-14 items-center gap-4 px-4 py-2.5 hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 sm:px-5"
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                  finished ? 'bg-emerald-600 text-white' : isNext ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {finished ? <Check className="h-4 w-4" aria-label="Đã xong" /> : session.day}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium text-slate-100">{session.titleVi}</span>
                {detail && <span className="block text-sm text-slate-400">{detail}</span>}
              </span>
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <SectionBar current="home">
          <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Tiếng Anh cho dev</h1>
        </SectionBar>
      </header>

      <Panel className="space-y-4" aria-busy={!mounted}>
        {next ? (
          <>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-100">
                {getSessionLabel(next)}: {next.titleVi}
              </h2>
              <p className="text-base leading-relaxed text-slate-400">{next.goalVi}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href={`/dev-english/session/${next.id}`} className={LINK_PRIMARY}>
                {started ? 'Học tiếp' : 'Bắt đầu'}
              </Link>
              {due > 0 && (
                <Link href="/dev-english/review" className="py-2 text-sm font-medium text-indigo-400 underline">
                  Chỉ ôn {due} thẻ đến hạn
                </Link>
              )}
            </div>
            {due > MAX_DUE_FOR_NEW && (
              <p className="text-sm leading-relaxed text-slate-400">
                Thẻ ôn đang dồn lại, nên cụm mới tạm dừng cho tới khi còn {MAX_DUE_FOR_NEW} thẻ trở xuống. Các phần khác vẫn học bình thường.
              </p>
            )}
            {todo && (
              <p className="text-sm text-slate-400">
                Còn {openSteps.length} phần chưa làm ở các buổi trước.{' '}
                <Link
                  href={`/dev-english/session/${todo.session.id}`}
                  onClick={() => openStep(todo)}
                  className="font-medium text-indigo-400 underline"
                >
                  {getSessionLabel(todo.session)}: {STEP_LABELS[todo.step].label}
                </Link>
              </p>
            )}
          </>
        ) : todo ? (
          <>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-100">Còn {openSteps.length} phần chưa làm</h2>
              <p className="text-base leading-relaxed text-slate-400">
                Bạn đã đi hết các buổi, nhưng còn vài phần bỏ qua hoặc mới được làm lại, như phần nghe. Mỗi ngày làm một
                phần là đủ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/dev-english/session/${todo.session.id}`}
                onClick={() => openStep(todo)}
                className={LINK_PRIMARY}
              >
                {getSessionLabel(todo.session)}: {STEP_LABELS[todo.step].label}
              </Link>
              {due > 0 && (
                <Link href="/dev-english/review" className="py-2 text-sm font-medium text-indigo-400 underline">
                  Ôn {due} thẻ đến hạn
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold text-slate-100">Bạn đã học xong các tuần hiện có</h2>
            <p className="text-base leading-relaxed text-slate-400">
              Các tuần tiếp theo chưa có nội dung. Trong lúc chờ, ôn thẻ đến hạn và luyện các lỗi hay gặp.
            </p>
            <Link href="/dev-english/review" className={LINK_PRIMARY}>
              {due > 0 ? `Ôn ${due} thẻ đến hạn` : 'Mở phần ôn'}
            </Link>
          </>
        )}
      </Panel>

      {/* Only the week being studied is open. */}
      <div className="divide-y divide-slate-800">
        {weeks.map(({ week, titleVi }) => {
          const sessions = devSessions.filter((session) => session.week === week);
          const done = mounted ? sessions.filter(({ id }) => progress.sessions[id]?.status === 'done').length : 0;
          return (
            <Fold
              key={week}
              open={mounted && week === next?.week}
              title={`Tuần ${week}: ${titleVi}`}
              note={mounted && `${done}/${sessions.length} buổi`}
            >
              {renderSessions(sessions)}
            </Fold>
          );
        })}
      </div>
    </div>
  );
}
