'use client';

import React from 'react';
import type { DevEnglishProgress } from '@/types/dev-english';
import { devItems, devSessions } from '@/data/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { cardId, getChatStats, getListeningScore } from '@/lib/dev-english/progress';
import { Backup } from './Backup';
import { SectionBar } from './SectionBar';

const ROADMAP = [
  { weeks: '1–2', title: 'Hỏi và nhờ giúp' },
  { weeks: '3–4', title: 'Báo việc đã làm, standup trên Slack' },
  { weeks: '5–6', title: 'Báo tiến độ, bàn giao' },
  { weeks: '7–8', title: 'Đề xuất, đồng ý, phản đối' },
  { weeks: '9–10', title: 'Debug qua chat' },
  { weeks: '11–12', title: 'Làm rõ yêu cầu, hẹn việc' },
];

function getSummary(progress: DevEnglishProgress): [string, string][] {
  const records = devSessions.flatMap((session) => progress.sessions[session.id] ?? []);
  const done = records.filter((record) => record.status === 'done').length;
  const listening = devSessions.map((session) => getListeningScore(session, progress.sessions[session.id]));
  const heard = listening.reduce((sum, { correct }) => sum + correct, 0);
  const gaps = listening.reduce((sum, { total }) => sum + total, 0);
  const chat = getChatStats(records.flatMap((record) => record.chat), devItems);
  const learned = devItems.filter((item) => progress.cards[cardId(item.id)]).length;
  return [
    ['Buổi đã xong', `${done}/${devSessions.length}`],
    ['Cụm đã học', `${learned}/${devItems.length}`],
    ['Điền đúng khi nghe', gaps ? `${heard}/${gaps}` : '–'],
    ['Lỗi trên 100 từ chat', chat.turns ? String(chat.errorsPer100Words) : '–'],
  ];
}

/** Numbers, the plan and the learner's data: looked at now and then, so kept off the daily page. */
export function DevProgress() {
  const mounted = useMounted();
  const { progress } = useDevEnglishProgress();
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <SectionBar current="progress" />
        <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">Tiến độ và lộ trình</h1>
      </header>

      {mounted ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
          {getSummary(progress).map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-slate-400">{label}</dt>
              <dd className="text-2xl font-bold tabular-nums text-slate-100">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="min-h-32 sm:min-h-14" aria-busy="true" />
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-100">Lộ trình 12 tuần</h2>
        <ol className="space-y-2">
          {ROADMAP.map(({ weeks, title }) => {
            const available = weeks === '3–4';
            return (
              <li key={weeks} className="flex gap-4 text-base">
                <span className="w-24 shrink-0 whitespace-nowrap text-slate-400">Tuần {weeks}</span>
                <span className={available ? 'font-semibold text-slate-100' : 'text-slate-400'}>{title}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-sm leading-relaxed text-slate-400">
          Hiện có tuần 3 và tuần 4. Các tuần sau được soạn dần, dựa trên kết quả học của bạn.
        </p>
      </section>

      {mounted && <Backup />}
    </div>
  );
}
