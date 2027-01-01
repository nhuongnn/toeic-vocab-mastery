import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Volume2 } from 'lucide-react';
import type { LexiconExample, ShownEntry } from '@/lib/dev-english/lexicon/rank';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { getReadHref } from '../blog/links';
import { IconButton } from '../video/controls';

const NEW_MS = 14 * 24 * 60 * 60 * 1000;

const getHref = ({ kind, url, start, blogId, publishedAt }: LexiconExample) =>
  kind === 'video' ? `/dev-english/videos/watch?v=${new URL(url).searchParams.get('v')}&t=${Math.floor(start ?? 0)}` : getReadHref(url, blogId, publishedAt);

/** One entry. Its sentences are loaded when it is opened. */
export function LexiconEntryRow({ item: { id, kind, title, meaningVi, useVi, videos, blogs, addedAt }, speak }: { item: ShownEntry; speak: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [examples, setExamples] = useState<LexiconExample[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now] = useState(() => Date.now());

  const load = async () => {
    setFailed(false);
    try {
      const res = await fetch(`/api/dev-english/lexicon/examples?id=${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setExamples(((await res.json()) as { examples: LexiconExample[] }).examples);
    } catch {
      setFailed(true);
    }
  };
  const toggle = () => {
    setOpen(!open);
    if (!open && !examples) void load();
  };

  return (
    <li>
      <div className="flex items-center pr-2 hover:bg-slate-800/60">
        <button
          type="button"
          aria-expanded={open}
          onClick={toggle}
          className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 pr-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="min-w-0 flex-1 leading-snug">
            <span className="block text-base font-semibold text-slate-100" lang={kind === 'grammar' ? 'vi' : 'en'}>
              {title}
              {addedAt && now - Date.parse(addedAt) < NEW_MS && <span className="ml-2 text-xs font-medium text-emerald-400" lang="vi">Mới</span>}
            </span>
            <span className="block text-sm text-slate-400" lang="vi">{meaningVi}</span>
          </span>
          <span className="shrink-0 text-right text-xs leading-relaxed tabular-nums text-slate-400">
            {videos > 0 && <span className="block">{videos} video</span>}
            {blogs > 0 && <span className="block">{blogs} blog</span>}
          </span>
          <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-slate-500 ${open ? 'rotate-180' : ''}`} />
        </button>
        {(kind === 'word' || kind === 'phrase') && (
          <IconButton label={`Nghe “${title}”`} onClick={() => speak(title)}>
            <Volume2 aria-hidden="true" className="h-4 w-4" />
          </IconButton>
        )}
      </div>
      {open && (
        <div className="space-y-3 pb-4 pl-4 pr-2">
          <p className="text-sm leading-relaxed text-slate-300" lang="vi">{useVi}</p>
          {failed ? (
            <p role="alert" className="text-sm text-slate-400">
              Chưa tải được câu ví dụ.{' '}
              <button type="button" onClick={() => void load()} className="font-medium text-indigo-400 underline">Thử lại</button>
            </p>
          ) : !examples ? (
            <p role="status" className="text-sm text-slate-400">Đang tải câu ví dụ…</p>
          ) : examples.length === 0 ? (
            <p className="text-sm text-slate-400">Chưa có câu ví dụ đủ rõ.</p>
          ) : (
            <ul className="space-y-3">
              {examples.map((example) => {
                const { before, target, after, start, title: source, author, url } = example;
                return (
                  <li key={url} className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="break-words text-base leading-relaxed text-slate-200" lang="en">
                        {before}<strong className="font-semibold text-indigo-400">{target}</strong>{after}
                      </p>
                      <Link href={getHref(example)} className="block truncate text-sm text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline">
                        {author}: {source}{start !== undefined && `, ${formatTime(start)}`}
                      </Link>
                    </div>
                    <IconButton label="Nghe câu này" onClick={() => speak(before + target + after)}>
                      <Volume2 aria-hidden="true" className="h-4 w-4" />
                    </IconButton>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
