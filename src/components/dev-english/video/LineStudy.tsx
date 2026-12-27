'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { BookmarkPlus, ChevronLeft, ChevronRight, Languages, Mic, Pause, Play, Repeat, RotateCcw } from 'lucide-react';
import type { VideoLine } from '@/types/dev-english';
import { useTranslate } from '@/hooks/useTranslate';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { Choice, KeyHints, SecondaryButton, keepFocus } from '../ui';
import { useShortcuts } from '../useShortcuts';
import { NoteForm } from './NoteForm';
import { Shadowing } from './Shadowing';
import { useActiveLine, type VideoPlayer } from './useVideoPlayer';

interface Props {
  player: VideoPlayer;
  videoId: string;
  videoTitle: string;
  lines: VideoLine[];
  /** Hide the text at first. Hearing comes before reading. */
  hideText?: boolean;
}

/** The sentence being said, with everything that can be done to it, above the whole transcript. */
export function LineStudy({ player, videoId, videoTitle, lines, hideText = false }: Props) {
  const active = useActiveLine(player, lines);
  const index = Math.max(0, active);
  const [hidden, setHidden] = useState(hideText);
  const [stepping, setStepping] = useState(false);
  const [looping, setLooping] = useState(false);
  /** The tool or peeked text belongs to one sentence and goes away with it. */
  const [open, setOpen] = useState<{ index: number; tool: 'note' | 'shadow' | 'peek' } | null>(null);
  const [translated, setTranslated] = useState<{ index: number; text: string | null } | null>(null);
  const { translate } = useTranslate();
  // While a note is being written, the sentence must not change under it.
  const [pinned, setPinned] = useState<number | null>(null);
  const shown = pinned ?? index;
  const shownLine = lines[shown];
  const tool = open?.index === shown ? open.tool : null;

  const playLine = useCallback(
    (at: number) => {
      const next = lines[at];
      if (!next) return;
      if (looping || stepping) player.playRange(next.start, next.end, { loop: looping });
      else player.playFrom(next.start);
    },
    [lines, looping, stepping, player]
  );
  const replay = () => player.playRange(shownLine.start, shownLine.end, { loop: looping });
  const toggle = () => {
    if (player.playing) player.pause();
    else if (pinned !== null) replay();
    else if (stepping) playLine(player.isRangeOver() ? Math.min(index + 1, lines.length - 1) : index);
    else if (looping) replay();
    else player.play();
  };
  const toggleLoop = () => {
    setLooping(!looping);
    if (!looping) player.playRange(shownLine.start, shownLine.end, { loop: true });
    else if (player.playing) player.play();
  };
  const toggleTranslation = async () => {
    if (translated?.index === shown) return setTranslated(null);
    setTranslated({ index: shown, text: null });
    const text = await translate(shownLine.text).then(
      (result) => result.translatedText,
      () => 'Chưa dịch được câu này.'
    );
    setTranslated((current) => (current?.index === shown ? { index: shown, text } : current));
  };
  const openTool = (next: 'note' | 'shadow') => {
    if (tool === next) return closeTool();
    player.pause();
    setPinned(shown);
    setOpen({ index: shown, tool: next });
  };
  const closeTool = () => {
    setPinned(null);
    setOpen(null);
  };
  const move = (step: number) => {
    closeTool();
    playLine(Math.min(Math.max(0, shown + step), lines.length - 1));
  };
  const select = useCallback(
    (at: number) => {
      setPinned(null);
      setOpen(null);
      playLine(at);
    },
    [playLine]
  );

  useShortcuts({
    listen: toggle,
    ArrowLeft: () => move(-1),
    ArrowRight: () => move(1),
    r: replay,
    l: toggleLoop,
    t: () => void toggleTranslation(),
    h: () => setHidden(!hidden),
    n: () => openTool('note'),
  });

  const textShown = !hidden || tool !== null;
  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <div className="min-h-16 space-y-2">
          {textShown ? (
            <p className="text-lg leading-relaxed text-slate-100" lang="en">{shownLine.text}</p>
          ) : (
            <button
              type="button"
              onClick={() => setOpen({ index: shown, tool: 'peek' })}
              className="py-1 text-left text-base text-slate-400 underline hover:text-slate-200"
            >
              Chữ đang ẩn. Chạm để xem riêng câu này
            </button>
          )}
          {translated?.index === shown && (
            <p className="text-base text-slate-400" role="status">{translated.text ?? 'Đang dịch…'}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <SecondaryButton {...keepFocus} aria-label="Câu trước" onClick={() => move(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </SecondaryButton>
          <SecondaryButton {...keepFocus} onClick={toggle} disabled={!player.ready}>
            {player.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {player.playing ? 'Dừng' : 'Phát'}
          </SecondaryButton>
          <SecondaryButton {...keepFocus} aria-label="Câu sau" onClick={() => move(1)}>
            <ChevronRight className="h-4 w-4" />
          </SecondaryButton>
          <SecondaryButton {...keepFocus} onClick={replay}>
            <RotateCcw className="h-4 w-4" /> Nghe lại câu
          </SecondaryButton>
          <SecondaryButton onClick={() => void toggleTranslation()} aria-pressed={translated?.index === shown}>
            <Languages className="h-4 w-4" /> Dịch
          </SecondaryButton>
          <SecondaryButton onClick={() => openTool('note')} aria-expanded={tool === 'note'}>
            <BookmarkPlus className="h-4 w-4" /> Lưu cụm
          </SecondaryButton>
          <SecondaryButton onClick={() => openTool('shadow')} aria-expanded={tool === 'shadow'}>
            <Mic className="h-4 w-4" /> Nhại lại
          </SecondaryButton>
        </div>

        {tool === 'note' && (
          <NoteForm key={shown} videoId={videoId} videoTitle={videoTitle} line={shownLine} onClose={closeTool} />
        )}
        {tool === 'shadow' && <Shadowing key={shown} player={player} line={shownLine} />}

        <div className="flex flex-wrap gap-2">
          <Choice selected={hidden} onClick={() => setHidden(!hidden)}>Ẩn chữ</Choice>
          <Choice selected={stepping} onClick={() => setStepping(!stepping)}>Dừng sau mỗi câu</Choice>
          <Choice selected={looping} onClick={toggleLoop}>
            <Repeat className="mr-1.5 inline h-4 w-4" />
            Lặp câu
          </Choice>
        </div>
        <KeyHints
          hints={[
            ['Ctrl / Space', 'phát, dừng'],
            ['← →', 'đổi câu'],
            ['R', 'nghe lại'],
            ['L', 'lặp'],
            ['T', 'dịch'],
            ['H', 'ẩn chữ'],
            ['N', 'lưu cụm'],
          ]}
        />
      </div>

      <LineList lines={lines} active={active < 0 ? null : (pinned ?? active)} hidden={hidden} onSelect={select} />
    </div>
  );
}

const LineList = memo(function LineList({
  lines,
  active,
  hidden,
  onSelect,
}: {
  lines: VideoLine[];
  active: number | null;
  hidden: boolean;
  onSelect: (index: number) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  // Scrolls the list only. scrollIntoView would move the page and push the video out of sight.
  useEffect(() => {
    const list = listRef.current;
    const row = active === null ? null : list?.children[active];
    if (!list || !(row instanceof HTMLElement)) return;
    // The list is positioned, so this is already the distance from its own top.
    const top = row.offsetTop;
    const isVisible = top >= list.scrollTop && top + row.offsetHeight <= list.scrollTop + list.clientHeight;
    if (!isVisible || top > list.scrollTop + list.clientHeight * 0.7) list.scrollTop = top - list.clientHeight * 0.3;
    // Hiding the text changes the height of the rows.
  }, [active, hidden]);

  return (
    <ol
      ref={listRef}
      aria-label="Phụ đề"
      className="relative max-h-[50vh] divide-y divide-slate-800/60 overflow-y-auto overscroll-contain rounded-2xl border border-slate-800 bg-slate-900"
    >
      {lines.map((line, at) => (
        <Row key={at} line={line} index={at} active={at === active} hidden={hidden} onSelect={onSelect} />
      ))}
    </ol>
  );
});

const Row = memo(function Row({
  line,
  index,
  active,
  hidden,
  onSelect,
}: {
  line: VideoLine;
  index: number;
  active: boolean;
  hidden: boolean;
  onSelect: (index: number) => void;
}) {
  return (
    <li className={active ? 'bg-indigo-500/15' : ''}>
      <button
        type="button"
        aria-current={active || undefined}
        onClick={() => onSelect(index)}
        className="flex w-full gap-3 px-4 py-2.5 text-left hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
      >
        <span className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-slate-500">{formatTime(line.start)}</span>
        <span className={`text-base leading-relaxed ${active ? 'text-slate-100' : 'text-slate-300'}`} lang="en">
          {hidden ? <span className="text-slate-500">{'•'.repeat(Math.min(24, Math.ceil(line.text.length / 3)))}</span> : line.text}
        </span>
      </button>
    </li>
  );
});
