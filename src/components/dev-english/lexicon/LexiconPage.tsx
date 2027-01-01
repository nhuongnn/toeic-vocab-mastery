'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { StudyKind } from '@/types/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import type { LexiconAnswer, SourceKind } from '@/lib/dev-english/lexicon/rank';
import { formatDate } from '../blog/links';
import { Pager } from '../Pager';
import { SectionBar } from '../SectionBar';
import { SecondaryButton, inputClass } from '../ui';
import { Segments } from '../video/controls';
import { LexiconEntryRow } from './LexiconEntryRow';

const KINDS: { id: StudyKind; label: string }[] = [
  { id: 'word', label: 'Từ vựng' },
  { id: 'phrase', label: 'Cụm từ' },
  { id: 'pattern', label: 'Cấu trúc' },
  { id: 'grammar', label: 'Ngữ pháp' },
];
const FROM: { id: 'all' | SourceKind; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'video', label: 'Khi nói (video)' },
  { id: 'blog', label: 'Khi viết (blog)' },
];
const PER_PAGE = 20;

const simplify = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

/** The English that comes back often in all videos and articles, with real sentences. */
export function LexiconPage() {
  const [answer, setAnswer] = useState<LexiconAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<StudyKind>('phrase');
  const [from, setFrom] = useState<(typeof FROM)[number]['id']>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const topRef = useRef<HTMLDivElement>(null);
  const { speak, stop } = useSpeech();

  // This page stays mounted after leaving, so a sentence still playing has to be stopped.
  useEffect(() => stop, [stop]);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/dev-english/lexicon', { signal });
      const data = (await res.json()) as LexiconAnswer & { error?: string };
      if (!res.ok) throw new Error(data.error);
      setAnswer(data);
      setError(null);
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error && err.message && !(err instanceof TypeError) ? err.message : 'Mất kết nối. Thử lại nhé.');
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only set after the answer arrives
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const wanted = simplify(query.trim());
  const countOf = ({ videos, blogs }: { videos: number; blogs: number }) => (from === 'video' ? videos : from === 'blog' ? blogs : videos + blogs);
  const fitting = (answer?.items ?? [])
    .filter((item) => countOf(item) > 0 && (!wanted || simplify(`${item.title} ${item.meaningVi}`).includes(wanted)))
    .sort((a, b) => countOf(b) - countOf(a));
  const items = fitting.filter((item) => item.kind === kind);
  const choose = (change: () => void) => {
    change();
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <SectionBar current="lexicon" />
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">Hay gặp trong video, blog</h1>
          {answer && answer.videos + answer.blogs > 0 && (
            <p className="text-base leading-relaxed text-slate-400">
              Lọc từ {answer.videos} video và {answer.blogs} bài blog, xếp theo mức độ phổ biến. Bấm vào từng mục để xem câu thật. Cập nhật {formatDate(answer.updatedAt)}.
            </p>
          )}
        </div>
      </header>

      {error && !answer ? (
        <div role="alert" className="space-y-3">
          <p className="text-base text-slate-300">{error}</p>
          <SecondaryButton onClick={() => void load()}>Thử lại</SecondaryButton>
        </div>
      ) : !answer ? (
        <p role="status" className="min-h-64 text-base text-slate-400">Đang tải…</p>
      ) : answer.items.length === 0 ? (
        <p className="text-base text-slate-400">Danh sách đang được tổng hợp. Quay lại sau ít phút.</p>
      ) : (
        <>
          <div ref={topRef} className="scroll-mt-4 space-y-3">
            <Segments
              label="Loại"
              fill
              value={kind}
              onChange={(id) => choose(() => setKind(id))}
              options={KINDS.map(({ id, label }) => ({
                id,
                label: <>{label} <span className="hidden text-xs font-normal text-slate-400 sm:inline">{fitting.filter((item) => item.kind === id).length}</span></>,
              }))}
            />
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={query}
                onChange={(event) => choose(() => setQuery(event.target.value))}
                placeholder="Tìm tiếng Anh hoặc tiếng Việt"
                aria-label="Tìm trong danh sách"
                className={`${inputClass} min-w-48 flex-1 !py-2`}
              />
              <Segments label="Nguồn" options={FROM} value={from} onChange={(id) => choose(() => setFrom(id))} />
            </div>
          </div>
          {items.length > 0 ? (
            <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
              {items.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((item) => <LexiconEntryRow key={item.id} item={item} speak={(text) => speak(text, 'en-US', 1)} />)}
            </ul>
          ) : (
            <p className="text-base text-slate-400">
              Không có mục nào{fitting.length > 0 && `. Có ${fitting.length} mục ở loại khác`}.
            </p>
          )}
          <Pager
            page={page}
            total={items.length}
            perPage={PER_PAGE}
            onChange={(next) => {
              setPage(next);
              topRef.current?.scrollIntoView({ block: 'start' });
            }}
          />
        </>
      )}
    </div>
  );
}
