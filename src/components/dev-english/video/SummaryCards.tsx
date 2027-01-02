'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import type { Summary, VideoLine } from '@/types/dev-english';
import type { VideoPart } from '@/lib/dev-english/video/transcript';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { Segments, SmallButton } from './controls';
import { scrollListTo } from './scrollListTo';
import type { SummaryControls } from './useSummary';
import { useActiveLine, type VideoPlayer } from './useVideoPlayer';

type Language = 'en' | 'vi' | 'both';
const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'both', label: 'Cả hai' },
  { id: 'en', label: 'Anh' },
  { id: 'vi', label: 'Việt' },
];

function SummaryText({ summary, language }: { summary: Summary; language: Language }) {
  return (
    <span className="block space-y-1">
      {language !== 'vi' && <span className="block text-base leading-relaxed text-slate-100" lang="en">{summary.en}</span>}
      {language !== 'en' && <span className="block text-sm leading-relaxed text-slate-400">{summary.vi}</span>}
    </span>
  );
}

/** Closed at first: a summary read by accident takes away the listening. */
function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-slate-200 hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
      >
        <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0 text-indigo-400" />
        <span className="flex-1">{title}</span>
        <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-slate-500 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-3 border-t border-slate-800 p-4">{children}</div>}
    </section>
  );
}

function Ask({ label, note, summary, onAsk }: { label: string; note: string; summary: SummaryControls; onAsk: () => void }) {
  return (
    <div className="space-y-2">
      <SmallButton disabled={summary.busy} onClick={onAsk}>
        <Sparkles aria-hidden="true" className="h-4 w-4" /> {summary.busy ? 'AI đang tóm tắt…' : label}
      </SmallButton>
      <p role="status" className="text-sm leading-relaxed text-slate-400">{note}</p>
      {summary.error && <p role="alert" className="text-sm text-rose-400">{summary.error}</p>}
    </div>
  );
}

/** Follows the video. Mounted only while the card is open, so opening it also goes to the part being played. */
function PartList({ player, lines, summary, language }: { player: VideoPlayer; lines: VideoLine[]; summary: SummaryControls; language: Language }) {
  const { parts, getPart } = summary;
  const spans = useMemo(
    () => parts.map(({ from, to }) => ({ text: '', start: lines[from].start, end: lines[to - 1].end })),
    [lines, parts]
  );
  const active = useActiveLine(player, spans);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    // Parts without a summary have no row, so the row is not simply the child at `active`.
    const row = list?.querySelector<HTMLElement>('[aria-current]');
    if (list && row) scrollListTo(list, row);
    // The language changes the height of the rows.
  }, [active, language]);

  return (
    <ol
      ref={listRef}
      aria-label="Ý chính từng đoạn"
      className="relative -mx-4 max-h-80 divide-y divide-slate-800/60 overflow-y-auto overscroll-contain border-t border-slate-800"
    >
      {parts.map((part, at) => {
        const gist = getPart(part);
        return (
          gist && (
            <li key={part.from} className={at === active ? 'bg-indigo-500/15' : ''}>
              <button
                type="button"
                aria-current={at === active || undefined}
                title="Phát từ đoạn này"
                onClick={() => player.playFrom(spans[at].start)}
                className="flex w-full gap-3 px-4 py-2.5 text-left hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
              >
                <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-slate-500">{formatTime(spans[at].start)}</span>
                <SummaryText summary={gist} language={language} />
              </button>
            </li>
          )
        );
      })}
    </ol>
  );
}

/** The whole video, then part by part. The part being played is marked. */
export function VideoSummaryCard({ player, lines, summary }: { player: VideoPlayer; lines: VideoLine[]; summary: SummaryControls }) {
  const [language, setLanguage] = useState<Language>('both');
  const { overall, parts, getPart } = summary;
  const isMissing = parts.some((part) => !getPart(part));
  return (
    <Fold title="Tóm tắt">
      {overall && (
        <>
          <Segments label="Ngôn ngữ tóm tắt" options={LANGUAGES} value={language} onChange={setLanguage} />
          <p><SummaryText summary={overall} language={language} /></p>
          <PartList player={player} lines={lines} summary={summary} language={language} />
        </>
      )}
      {(!overall || isMissing) && (
        <Ask
          label={overall ? 'Tóm tắt lại cho đủ các đoạn' : 'Tóm tắt bằng AI'}
          note="Ý chính cả bài và từng đoạn khoảng một phút, bằng tiếng Anh và tiếng Việt. Tính một lượt AI, làm xong thì ai mở cũng có. Bài dài có thể mất gần một phút."
          summary={summary}
          onAsk={summary.askAll}
        />
      )}
    </Fold>
  );
}

/** The gist of the part being practised. */
export function PartSummaryCard({ part, summary }: { part: VideoPart; summary: SummaryControls }) {
  const [language, setLanguage] = useState<Language>('both');
  const gist = summary.getPart(part);
  return (
    <Fold title="Ý chính của đoạn">
      {gist ? (
        <>
          <Segments label="Ngôn ngữ tóm tắt" options={LANGUAGES} value={language} onChange={setLanguage} />
          <p><SummaryText summary={gist} language={language} /></p>
        </>
      ) : (
        <Ask
          label="Tóm tắt đoạn này"
          note="Nên nghe một lần rồi hãy xem, để tự kiểm tra mình đã nắm được ý chính chưa. Tính một lượt AI."
          summary={summary}
          onAsk={() => summary.askPart(part)}
        />
      )}
    </Fold>
  );
}
