'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { DevSession, SessionRecord } from '@/types/dev-english';
import { devItems, getChatItems, getSessionLabel } from '@/data/dev-english';
import { ERROR_TYPE_LABELS } from '@/lib/dev-english/corrections';
import { getChatStats, getListeningScore } from '@/lib/dev-english/progress';
import { sameWords } from '@/lib/dev-english/text';
import { Panel, PrimaryButton, SecondaryButton, StepTitle, Verdict, inputClass, typingProps } from './ui';

const MAX_RETYPE = 3;

interface Props {
  session: DevSession;
  record: SessionRecord;
  nextSession: DevSession | null;
  onRetyped: (key: string, correct: boolean) => void;
  onFinish: () => void;
  onRestart: () => void;
}

export function WrapStep({ session, record, nextSession, onRetyped, onFinish, onRestart }: Props) {
  const items = getChatItems(session);
  const stats = getChatStats(record.chat, devItems);
  const usedNew = items.filter((item) => stats.usedItemIds.includes(item.id));
  const toRetype = stats.corrections.slice(0, MAX_RETYPE);
  const [index, setIndex] = useState(() => toRetype.filter((_, at) => record.retyped[at] !== undefined).length);
  const listening = getListeningScore(session, record);
  const done = record.status === 'done';

  if (!done && index < toRetype.length) {
    return (
      <div className="space-y-5">
        <StepTitle
          title={`Gõ lại câu đúng ${index + 1}/${toRetype.length}`}
          note="Đây là câu bạn viết sai khi chat. Gõ lại bản đúng từ trí nhớ."
        />
        <Retype
          key={index}
          original={toRetype[index].original}
          fixed={toRetype[index].correction.fixed}
          why={toRetype[index].correction.whyVi}
          onAnswer={(correct) => onRetyped(String(index), correct)}
          onNext={() => setIndex(index + 1)}
        />
      </div>
    );
  }

  const rows: [string, string][] = [];
  if (listening.total) {
    const helped = listening.helpedLines ? `, ${listening.helpedLines} câu cần nghe chậm hoặc gợi ý` : '';
    rows.push(['Điền từ khi nghe', `đúng ${listening.correct}/${listening.total} chỗ${helped}`]);
  }
  const drills = Object.values(record.drills);
  if (drills.length) rows.push(['Ngữ pháp', `đúng ${drills.filter(Boolean).length}/${drills.length} câu`]);
  if (stats.turns) {
    rows.push(['Đã chat', `${stats.turns} tin, ${stats.words} từ`]);
    rows.push(['Lỗi khi chat', stats.errors ? `${stats.errors} lỗi, tức ${stats.errorsPer100Words} lỗi trên 100 từ` : 'không có lỗi nào']);
    if (stats.averageReplySeconds !== null) rows.push(['Thời gian trả lời', `trung bình ${stats.averageReplySeconds} giây`]);
    if (stats.reveals) rows.push(['Mở chữ khi nghe', `${stats.reveals} tin`]);
  }

  return (
    <div className="space-y-5">
      <StepTitle title={done ? 'Đã xong buổi này' : 'Kết quả buổi học'} />
      <Panel className="space-y-5">
        {rows.length > 0 ? (
          <dl className="divide-y divide-slate-800">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-2.5 text-base">
                <dt className="text-slate-400">{label}</dt>
                <dd className="font-medium text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-base text-slate-300">Bạn chưa làm bước nào trong buổi này.</p>
        )}
        {stats.turns > 0 && (
          <p className="text-sm leading-relaxed text-slate-300">
            {usedNew.length > 0 ? (
              <>
                Bạn đã dùng trong lúc chat:{' '}
                <strong lang="en">{usedNew.map((item) => item.text).join(', ')}</strong>.
              </>
            ) : (
              'Bạn chưa dùng cụm nào trong danh sách. Buổi sau, mở phần gợi ý trước khi bắt đầu chat.'
            )}
          </p>
        )}
        {stats.errorTypes.length > 0 && (
          <p className="text-sm leading-relaxed text-slate-300">
            Lỗi gặp nhiều nhất: {ERROR_TYPE_LABELS[stats.errorTypes[0].type].toLowerCase()} (trong {stats.errorTypes[0].count} tin).
          </p>
        )}
        {done ? (
          <div className="flex flex-wrap gap-3">
            {nextSession && nextSession.id !== session.id && (
              <Link
                href={`/dev-english/session/${nextSession.id}`}
                className="inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                {getSessionLabel(nextSession)}: {nextSession.titleVi}
              </Link>
            )}
            <Link
              href="/dev-english"
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Về trang chính
            </Link>
            <SecondaryButton onClick={onRestart}>Học lại buổi này</SecondaryButton>
          </div>
        ) : (
          <PrimaryButton onClick={onFinish}>Hoàn thành buổi {session.day}</PrimaryButton>
        )}
      </Panel>
    </div>
  );
}

function Retype({
  original,
  fixed,
  why,
  onAnswer,
  onNext,
}: {
  original: string;
  fixed: string;
  why: string;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
}) {
  const [text, setText] = useState('');
  const [correct, setCorrect] = useState<boolean | null>(null);
  return (
    <Panel className="space-y-4">
      <p className="text-base text-slate-300">
        Bạn đã viết: <span lang="en">{original}</span>
      </p>
      {correct === null ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const ok = sameWords(fixed, text);
            setCorrect(ok);
            onAnswer(ok);
          }}
        >
          <input
            {...typingProps}
            autoFocus
            aria-label="Câu đúng"
            className={inputClass}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <PrimaryButton type="submit" disabled={!text.trim()}>
            Kiểm tra
          </PrimaryButton>
        </form>
      ) : (
        <>
          <Verdict ok={correct}>
            <p className="text-base" lang="en">
              {fixed}
            </p>
            <p className="mt-1 text-slate-400">{why}</p>
          </Verdict>
          <PrimaryButton autoFocus onClick={onNext}>
            Tiếp
          </PrimaryButton>
        </>
      )}
    </Panel>
  );
}
