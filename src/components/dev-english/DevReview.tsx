'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getDevItem } from '@/data/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { dueCardIds, reviewCard, splitCardId } from '@/lib/dev-english/progress';
import { ReviewCards } from './ReviewCards';
import { Panel } from './ui';

export function DevReview() {
  const mounted = useMounted();
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <Link href="/dev-english" className="inline-flex items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" /> Tiếng Anh cho dev
        </Link>
        <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">Ôn thẻ đến hạn</h1>
      </header>
      {mounted ? <DueCards /> : <div className="min-h-64" aria-busy="true" />}
    </div>
  );
}

function DueCards() {
  const router = useRouter();
  const { progress, update } = useDevEnglishProgress();
  const findDue = () => dueCardIds(progress).filter((id) => getDevItem(splitCardId(id).itemId));
  const [cardIds, setCardIds] = useState(findDue);

  if (cardIds.length === 0) {
    const due = findDue();
    return (
      <Panel className="space-y-4">
        <p className="text-base leading-relaxed text-slate-200">
          {due.length > 0 ? `Có ${due.length} thẻ mới đến hạn.` : 'Hôm nay không có thẻ nào đến hạn.'}
        </p>
        {due.length > 0 && (
          <button type="button" className="text-sm font-medium text-indigo-400 underline" onClick={() => setCardIds(due)}>
            Ôn ngay
          </button>
        )}
        {due.length === 0 && (
          <Link href="/dev-english/phrases" className="inline-block py-1 text-sm font-medium text-indigo-400 underline">
            Luyện thêm bằng lật thẻ
          </Link>
        )}
      </Panel>
    );
  }
  return (
    <ReviewCards
      cardIds={cardIds}
      onGrade={(id, correct) => update((current) => reviewCard(current, id, correct))}
      onDone={() => {
        // This page stays mounted after leaving, so clear the finished list for the next visit.
        setCardIds([]);
        router.push('/dev-english');
      }}
      doneLabel="Về trang chính"
    />
  );
}
