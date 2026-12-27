'use client';

import React from 'react';
import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import type { DevEnglishProgress } from '@/types/dev-english';
import { devItems, devSessions, devWeeks, getSessionLabel, mistakeTopics } from '@/data/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import {
  MAX_DUE_FOR_NEW,
  SESSION_STEPS,
  cardId,
  getChatStats,
  getListeningScore,
  getNextSession,
  getOpenSteps,
  updateSession,
} from '@/lib/dev-english/progress';
import { findDueCards } from '@/lib/dev-english/video/notes';
import { groupMistakes } from '@/lib/dev-english/mistakes';
import { Backup } from './Backup';
import { STEP_LABELS } from './SessionPlayer';
import { Panel } from './ui';

const ROADMAP = [
  { weeks: '1–2', title: 'Hỏi và nhờ giúp' },
  { weeks: '3–4', title: 'Báo việc đã làm, standup trên Slack' },
  { weeks: '5–6', title: 'Báo tiến độ, bàn giao' },
  { weeks: '7–8', title: 'Đề xuất, đồng ý, phản đối' },
  { weeks: '9–10', title: 'Debug qua chat' },
  { weeks: '11–12', title: 'Làm rõ yêu cầu, hẹn việc' },
];

const LINK_PRIMARY =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

function getSummary(progress: DevEnglishProgress): [string, string][] {
  const records = devSessions.flatMap((session) => progress.sessions[session.id] ?? []);
  const listening = devSessions.map((session) => getListeningScore(session, progress.sessions[session.id]));
  const heard = listening.reduce((sum, { correct }) => sum + correct, 0);
  const gaps = listening.reduce((sum, { total }) => sum + total, 0);
  const chat = getChatStats(records.flatMap((record) => record.chat), devItems);
  const learned = devItems.filter((item) => progress.cards[cardId(item.id)]).length;

  const rows: [string, string][] = [];
  if (learned) rows.push(['Cụm đã học', `${learned}/${devItems.length}`]);
  if (gaps) rows.push(['Điền từ khi nghe', `đúng ${heard}/${gaps}`]);
  if (chat.turns) rows.push(['Lỗi khi chat', `${chat.errorsPer100Words} trên 100 từ`]);
  return rows;
}

export function DevEnglishHome() {
  const mounted = useMounted();
  const { progress, update } = useDevEnglishProgress();
  const next = getNextSession(progress, devSessions);
  const due = mounted ? findDueCards(progress).length : 0;
  const summary = mounted ? getSummary(progress) : [];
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
  const mistakes = mounted ? groupMistakes(Object.values(progress.sessions).flatMap((record) => record.chat)) : null;
  const mistakeCounts = mistakeTopics
    .map(({ id, titleVi }) => ({ id, titleVi, count: mistakes?.[id].length ?? 0 }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl">Tiếng Anh cho dev</h1>
        <p className="max-w-2xl text-base leading-relaxed text-slate-300">
          Nghe hội thoại ngắn giữa các dev, học những cụm họ hay dùng, rồi dùng ngay khi chat với đồng nghiệp AI.
          Mỗi buổi 45 phút, mỗi tuần 5 buổi. Tiến độ ở đây tách riêng khỏi phần TOEIC.
        </p>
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

      {summary.length > 0 && (
        <dl className="grid gap-4 sm:grid-cols-3">
          {summary.map(([label, value]) => (
            <div key={label} className="border-l-2 border-slate-700 pl-4">
              <dt className="text-sm text-slate-400">{label}</dt>
              <dd className="text-xl font-bold text-slate-100">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-100">Nghe thêm bằng video</h2>
        <p className="text-base leading-relaxed text-slate-300">
          Fireship, ByteByteGo, Dan Vega, Java Brains, Amigoscode, Syntax, hoặc link YouTube bất kỳ. Xem lại từng câu và lưu cụm
          hay dùng.
        </p>
        <div className="flex flex-wrap gap-x-6">
          <Link href="/dev-english/videos" className="py-2 text-sm font-medium text-indigo-400 underline">
            Chọn video
          </Link>
          <Link href="/dev-english/notes" className="py-2 text-sm font-medium text-indigo-400 underline">
            Sổ ghi từ video{mounted && ` (${Object.keys(progress.notes).length})`}
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 className="text-lg font-bold text-slate-100">Lỗi hay gặp khi chat</h2>
          <Link href="/dev-english/mistakes" className="py-2 text-sm font-medium text-indigo-400 underline">
            Luyện sửa lỗi
          </Link>
        </div>
        {mistakeCounts.length > 0 ? (
          <ul className="space-y-1 text-base text-slate-300">
            {mistakeCounts.map(({ id, titleVi, count }) => (
              <li key={id}>
                {titleVi}: <span className="font-semibold text-slate-100">{count} tin</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm leading-relaxed text-slate-400">
            Ba nhóm lỗi người Việt hay mắc. Khi bạn chat, app sẽ đếm xem bạn mắc nhóm nào nhiều nhất.
          </p>
        )}
      </section>

      <Link href="/dev-english/phrases" className="inline-block py-2 text-sm font-medium text-indigo-400 underline">
        Xem và lật thẻ {devItems.length} cụm từ
      </Link>

      {weeks.map(({ week, titleVi }) => (
        <section key={week} className="space-y-3">
          <h2 className="text-lg font-bold text-slate-100">
            Tuần {week}: {titleVi}
          </h2>
          <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
            {devSessions
              .filter((session) => session.week === week)
              .map((session) => {
                const record = mounted ? progress.sessions[session.id] : undefined;
                const done = record?.status === 'done';
                const open = done ? getOpenSteps(session, record) : [];
                return (
                  <li key={session.id}>
                    <Link
                      href={`/dev-english/session/${session.id}`}
                      className="flex items-center gap-4 px-4 py-4 hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 sm:px-5"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                          done && open.length === 0 ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {done && open.length === 0 ? <Check className="h-4 w-4" aria-label="Đã xong" /> : session.day}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-semibold text-slate-100">{session.titleVi}</span>
                        <span className="block text-sm text-slate-400">
                          {record && !done && record.step > 0
                            ? `Đang ở bước ${record.step + 1}/${SESSION_STEPS.length}`
                            : open.length > 0
                              ? `Còn thiếu: ${open.map((step) => STEP_LABELS[step].label).join(', ')}`
                              : `Nghe hội thoại ngắn, ${session.chat.mode === 'voice' ? 'chat bằng tin nhắn thoại' : 'chat chữ'}`}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                    </Link>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-100">Lộ trình nghe và chat, 12 tuần</h2>
        <ol className="space-y-2">
          {ROADMAP.map(({ weeks, title }) => {
            const available = weeks === '3–4';
            return (
              <li key={weeks} className="flex gap-4 text-base">
                <span className="w-24 shrink-0 whitespace-nowrap text-slate-400">Tuần {weeks}</span>
                <span className={available ? 'font-semibold text-slate-100' : 'text-slate-400'}>
                  {title}
                  {available && ' (đã có cả hai tuần)'}
                </span>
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
