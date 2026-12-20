'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';
import type { DevItem } from '@/types/dev-english';
import { devItems, devSessions, getDevItem, getSessionLabel } from '@/data/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { useSpeech } from '@/hooks/useSpeech';
import { startDeck, type FlipDeck } from '@/lib/dev-english/flip-deck';
import { getChatStats, getItemStatus, type ItemStatus } from '@/lib/dev-english/progress';
import { FlipCards } from './FlipCards';
import { PhraseCard } from './PhraseCard';
import { Choice, Panel, PrimaryButton, SecondaryButton } from './ui';

const STATUS_LABELS: Record<ItemStatus, string> = { new: 'Chưa học', learning: 'Đang học', known: 'Đã thuộc' };
const FILTERS: ('all' | ItemStatus)[] = ['all', 'new', 'learning', 'known'];

export function DevPhrases() {
  const mounted = useMounted();
  const { progress } = useDevEnglishProgress();
  const { speak, stop } = useSpeech();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [deck, setDeck] = useState<FlipDeck | null>(null);

  // This page stays mounted after leaving, so a sentence still playing has to be stopped.
  useEffect(() => stop, [stop]);

  // Saved progress is only readable in the browser; until then every phrase counts as not learned.
  const statusOf = (item: DevItem): ItemStatus => (mounted ? getItemStatus(progress, item.id) : 'new');
  const usedInChat = new Set(
    mounted ? getChatStats(Object.values(progress.sessions).flatMap((record) => record.chat), devItems).usedItemIds : []
  );
  const matches = (item: DevItem) => filter === 'all' || statusOf(item) === filter;
  const groups = devSessions
    .map((session) => ({
      session,
      items: session.itemIds.map(getDevItem).filter((item): item is DevItem => item !== undefined && matches(item)),
    }))
    .filter(({ items }) => items.length > 0);
  const shown = groups.flatMap(({ items }) => items);

  const practise = (items: DevItem[]) => {
    stop();
    setDeck(startDeck(items.map((item) => item.id)));
  };

  if (deck) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
        <FlipCards deck={deck} onChange={setDeck} onClose={() => setDeck(null)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <Link href="/dev-english" className="inline-flex items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" /> Tiếng Anh cho dev
        </Link>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">Tất cả cụm từ</h1>
          <p className="text-base leading-relaxed text-slate-400">
            Một cụm được tính là đã thuộc khi bạn nhớ đúng cả thẻ nghe lẫn thẻ gõ, sau 1 ngày rồi sau 6 ngày.
          </p>
        </div>
      </header>

      <div role="group" aria-label="Lọc theo mức độ thuộc" className="flex flex-wrap gap-2">
        {FILTERS.map((value) => {
          const count = value === 'all' ? devItems.length : devItems.filter((item) => statusOf(item) === value).length;
          return (
            <Choice key={value} selected={filter === value} disabled={!mounted} onClick={() => setFilter(value)}>
              {value === 'all' ? 'Tất cả' : STATUS_LABELS[value]} ({mounted || value === 'all' ? count : '…'})
            </Choice>
          );
        })}
      </div>

      {shown.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PrimaryButton disabled={!mounted} onClick={() => practise(shown)}>
            Lật thẻ {shown.length} cụm
          </PrimaryButton>
          <p className="text-sm text-slate-400">Luyện thêm lúc nào cũng được, không làm đổi lịch ôn.</p>
        </div>
      )}

      {groups.length === 0 && (
        <Panel>
          <p className="text-base text-slate-200">
            {filter === 'new' ? 'Bạn đã học hết các cụm hiện có.' : 'Chưa có cụm nào ở mức này.'}
          </p>
        </Panel>
      )}

      {groups.map(({ session, items }) => (
        <section key={session.id} className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-100">
              {getSessionLabel(session)}: {session.titleVi}
            </h2>
            <SecondaryButton
              className="shrink-0"
              disabled={!mounted}
              aria-label={`Lật thẻ ${items.length} cụm của ${getSessionLabel(session).toLowerCase()}`}
              onClick={() => practise(items)}
            >
              Lật thẻ
            </SecondaryButton>
          </div>
          <ul className="space-y-3">
            {items.map((item) => {
              const status = statusOf(item);
              return (
                <PhraseCard key={item.id} item={item} onListen={(sentence) => speak(sentence, 'en-US', 1)}>
                  {mounted && (
                    <p className="flex flex-wrap items-center gap-x-2 pt-1 text-sm font-medium text-slate-300">
                      {status === 'known' && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                      {STATUS_LABELS[status]}
                      {usedInChat.has(item.id) && ', đã dùng khi chat'}
                    </p>
                  )}
                </PhraseCard>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
