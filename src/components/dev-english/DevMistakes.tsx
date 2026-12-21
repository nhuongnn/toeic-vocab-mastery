'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { MistakeTopicId } from '@/types/dev-english';
import { mistakeTopics } from '@/data/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { groupMistakes } from '@/lib/dev-english/mistakes';
import { DrillSet } from './DrillSet';
import { Panel, PrimaryButton } from './ui';
import { SHORTCUT_SCOPE } from './useShortcuts';

const MAX_EXAMPLES = 3;

export function DevMistakes() {
  const mounted = useMounted();
  const { progress, update } = useDevEnglishProgress();
  const [openId, setOpenId] = useState<MistakeTopicId | null>(null);

  if (!mounted) return <div className="min-h-[70vh]" aria-busy="true" />;

  const { mistakeDrills } = progress;
  const mine = groupMistakes(Object.values(progress.sessions).flatMap((record) => record.chat));
  const open = mistakeTopics.find((topic) => topic.id === openId);
  const show = (id: MistakeTopicId | null) => {
    setOpenId(id);
    window.scrollTo({ top: 0 });
  };

  if (open) {
    const examples = mine[open.id].slice(-MAX_EXAMPLES);
    return (
      <div {...SHORTCUT_SCOPE} className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <button
          type="button"
          onClick={() => show(null)}
          className="inline-flex items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" /> Lỗi hay gặp
        </button>
        {examples.length > 0 && (
          <Panel className="space-y-3">
            <h2 className="text-base font-semibold text-slate-200">Câu bạn đã viết khi chat</h2>
            <ul className="space-y-3">
              {examples.map(({ original, fixed }, index) => (
                <li key={index} lang="en">
                  <span className="block text-sm text-slate-400">{original}</span>
                  <span className="block text-base text-slate-100">{fixed}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <DrillSet
          key={open.id}
          lesson={open}
          answered={mistakeDrills}
          onAnswer={(id, correct) =>
            update((current) => ({
              ...current,
              mistakeDrills: { ...current.mistakeDrills, [id]: correct },
              updatedAt: new Date().toISOString(),
            }))
          }
        >
          <PrimaryButton onClick={() => show(null)}>Về danh sách lỗi</PrimaryButton>
        </DrillSet>
      </div>
    );
  }

  const topics = [...mistakeTopics].sort((a, b) => mine[b.id].length - mine[a.id].length);
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <Link href="/dev-english" className="inline-flex items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" /> Tiếng Anh cho dev
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">Lỗi hay gặp khi chat</h1>
          <p className="text-base leading-relaxed text-slate-400">
            Nhóm bạn mắc nhiều nhất đứng đầu. Mỗi nhóm khoảng 5 phút, mỗi ngày luyện một nhóm là đủ.
          </p>
        </div>
      </header>
      <ul className="space-y-4">
        {topics.map((topic) => {
          const count = mine[topic.id].length;
          const done = topic.drills.filter((drill) => mistakeDrills[drill.id] !== undefined).length;
          const correct = topic.drills.filter((drill) => mistakeDrills[drill.id]).length;
          return (
            <li key={topic.id}>
              <Panel className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <h2 className="text-lg font-bold text-slate-100">{topic.titleVi}</h2>
                  <p className="text-sm text-slate-400">
                    {count > 0 ? `Bạn mắc trong ${count} tin nhắn. ` : 'Chưa thấy trong các cuộc chat của bạn. '}
                    {done > 0 && `Đã luyện ${done}/${topic.drills.length} câu, đúng ${correct}.`}
                  </p>
                </div>
                <PrimaryButton aria-label={`Luyện: ${topic.titleVi}`} onClick={() => show(topic.id)}>
                  {done === 0 ? 'Luyện' : done < topic.drills.length ? 'Luyện tiếp' : 'Xem lại'}
                </PrimaryButton>
              </Panel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
