'use client';

import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { BookmarkPlus, ChevronLeft, ChevronRight, Keyboard, Languages, Mic, Pause, Play, RotateCcw } from 'lucide-react';
import { createPortal } from 'react-dom';
import type { VideoLine } from '@/types/dev-english';
import { useTranslate } from '@/hooks/useTranslate';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { KeyHints, keepFocus } from '../ui';
import { useShortcuts } from '../useShortcuts';
import { NoteForm } from './NoteForm';
import { Shadowing } from './Shadowing';
import { StressedText } from './StressedText';
import { Chip, IconButton } from './controls';
import { useActiveLine, type VideoPlayer } from './useVideoPlayer';

interface Props {
  player: VideoPlayer;
  /** Where the sentence and its controls go: under the video. */
  below: HTMLElement | null;
  videoId: string;
  videoTitle: string;
  lines: VideoLine[];
  /** Hide the text at first. Hearing comes before reading. */
  hideText?: boolean;
}

const REST_KEY = 'dev_english_video_rest';
/** Seconds of silence after each sentence in step mode. 0 waits for the learner. */
const RESTS = [0, 1, 2, 3, 5, 8, 10, 15, 20, 30];

function readRest(): number {
  try {
    const stored = Number(localStorage.getItem(REST_KEY));
    return RESTS.includes(stored) ? stored : 0;
  } catch {
    return 0;
  }
}

function storeRest(seconds: number) {
  try {
    localStorage.setItem(REST_KEY, String(seconds));
  } catch {
    // Still used until the page is closed.
  }
}

const LIST_KEY = 'dev_english_video_list';

function readListShown(): boolean {
  try {
    return localStorage.getItem(LIST_KEY) !== 'off';
  } catch {
    return true;
  }
}

function storeListShown(shown: boolean) {
  try {
    localStorage.setItem(LIST_KEY, shown ? 'on' : 'off');
  } catch {
    // Still used until the page is closed.
  }
}

/** The sentence being said, with everything that can be done to it, under the video, and the whole transcript. */
export function LineStudy({ player, below, videoId, videoTitle, lines, hideText = false }: Props) {
  const active = useActiveLine(player, lines);
  const index = Math.max(0, active);
  const [hidden, setHidden] = useState(hideText);
  const [stepping, setStepping] = useState(false);
  const [rest, setRest] = useState(readRest);
  /** The learner stopped the wait for the next sentence. */
  const [held, setHeld] = useState(false);
  const [looping, setLooping] = useState(false);
  const [stressed, setStressed] = useState(true);
  const [listShown, setListShown] = useState(readListShown);
  const [keysShown, setKeysShown] = useState(false);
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
      setHeld(false);
      if (looping || stepping) player.playRange(next.start, next.end, { loop: looping, tight: stepping });
      else player.playFrom(next.start);
    },
    [lines, looping, stepping, player]
  );
  const replay = () => {
    setHeld(false);
    player.playRange(shownLine.start, shownLine.end, { loop: looping, tight: stepping });
  };
  const resting =
    stepping && rest > 0 && !held && !looping && pinned === null && !player.playing && index < lines.length - 1 && player.isRangeOver();
  useEffect(() => {
    if (!resting) return;
    const timer = setTimeout(() => {
      // The sentence may just have been started again, which the player reports a moment later.
      if (player.isRangeOver()) playLine(index + 1);
    }, rest * 1000);
    return () => clearTimeout(timer);
  }, [resting, rest, index, player, playLine]);
  const toggle = () => {
    if (player.playing) player.pause();
    else if (resting) setHeld(true);
    else if (pinned !== null) replay();
    else if (stepping) playLine(player.isRangeOver() ? Math.min(index + 1, lines.length - 1) : index);
    else if (looping) replay();
    else player.play();
  };
  const toggleLoop = () => {
    setLooping(!looping);
    if (!looping) player.playRange(shownLine.start, shownLine.end, { loop: true });
    else if (player.playing && stepping) player.stopAfter(shownLine.start, shownLine.end);
    else if (player.playing) player.play();
  };
  const toggleStepping = () => {
    setStepping(!stepping);
    // A video that stands still must not start by itself.
    setHeld(!player.playing);
    // A loop goes on until it is turned off, and an open tool plays its own sentence.
    if (!player.playing || looping || pinned !== null) return;
    if (!stepping) player.stopAfter(shownLine.start, shownLine.end);
    else player.play();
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
  const toggleList = () => {
    setListShown(!listShown);
    storeListShown(!listShown);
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
    s: toggleList,
  });

  const textShown = !hidden || tool !== null;
  return (
    <>
      {below &&
        createPortal(
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div className="min-h-16 space-y-2">
              {textShown ? (
                <p className="text-lg leading-relaxed text-slate-100" lang="en">
                  {stressed ? <StressedText text={shownLine.text} /> : shownLine.text}
                </p>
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

            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-0.5">
                <IconButton {...keepFocus} label="Câu trước" hint="←" onClick={() => move(-1)}>
                  <ChevronLeft aria-hidden="true" className="h-5 w-5" />
                </IconButton>
                <button
                  type="button"
                  {...keepFocus}
                  onClick={toggle}
                  disabled={!player.ready}
                  aria-label={player.playing || resting ? 'Dừng' : 'Phát'}
                  title={`${player.playing || resting ? 'Dừng' : 'Phát'} (Ctrl hoặc Space)`}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
                >
                  {player.playing || resting ? <Pause aria-hidden="true" className="h-4 w-4" /> : <Play aria-hidden="true" className="h-4 w-4" />}
                </button>
                <IconButton {...keepFocus} label="Câu sau" hint="→" onClick={() => move(1)}>
                  <ChevronRight aria-hidden="true" className="h-5 w-5" />
                </IconButton>
                <IconButton {...keepFocus} label="Nghe lại câu" hint="R" onClick={replay}>
                  <RotateCcw aria-hidden="true" className="h-4 w-4" />
                </IconButton>
              </div>
              <div className="flex items-center gap-0.5">
                <IconButton
                  label="Dịch"
                  hint="T"
                  aria-pressed={translated?.index === shown}
                  on={translated?.index === shown}
                  onClick={() => void toggleTranslation()}
                  className="sm:px-2.5"
                >
                  <Languages aria-hidden="true" className="h-4 w-4" />
                  <span className="hidden sm:inline">Dịch</span>
                </IconButton>
                <IconButton label="Lưu cụm" hint="N" aria-expanded={tool === 'note'} on={tool === 'note'} onClick={() => openTool('note')} className="sm:px-2.5">
                  <BookmarkPlus aria-hidden="true" className="h-4 w-4" />
                  <span className="hidden sm:inline">Lưu cụm</span>
                </IconButton>
                <IconButton label="Nhại lại" aria-expanded={tool === 'shadow'} on={tool === 'shadow'} onClick={() => openTool('shadow')} className="sm:px-2.5">
                  <Mic aria-hidden="true" className="h-4 w-4" />
                  <span className="hidden sm:inline">Nhại lại</span>
                </IconButton>
              </div>
            </div>

            {tool === 'note' && (
              <NoteForm key={shown} videoId={videoId} videoTitle={videoTitle} line={shownLine} onClose={closeTool} />
            )}
            {tool === 'shadow' && <Shadowing key={shown} player={player} line={shownLine} />}

            <div className="flex flex-wrap items-center gap-1 border-t border-slate-800 pt-3">
              <Chip on={looping} onClick={toggleLoop} title="Lặp câu đang nghe (L)">Lặp câu</Chip>
              <Chip on={stepping} onClick={toggleStepping} title="Dừng sau mỗi câu">Từng câu</Chip>
              {stepping && (
                <select
                  aria-label="Nghỉ sau mỗi câu"
                  title={looping ? 'Chưa có tác dụng khi đang lặp câu' : 'Nghỉ bao lâu rồi tự phát câu sau'}
                  value={rest}
                  disabled={looping}
                  onChange={(event) => {
                    const seconds = Number(event.target.value);
                    setRest(seconds);
                    storeRest(seconds);
                    // Gives the keys back to the player.
                    event.target.blur();
                  }}
                  className="h-7 rounded-full border border-slate-700 bg-slate-900 px-2 text-xs font-medium text-slate-300 pointer-coarse:h-9 disabled:cursor-not-allowed disabled:opacity-40 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  {RESTS.map((seconds) => (
                    <option key={seconds} value={seconds}>{seconds ? `Nghỉ ${seconds} giây` : 'Chờ bấm Phát'}</option>
                  ))}
                </select>
              )}
              <Chip on={hidden} onClick={() => setHidden(!hidden)} title="Ẩn chữ (H)">Ẩn chữ</Chip>
              <Chip on={listShown} onClick={toggleList} title="Hiện danh sách câu phụ đề (S)">Danh sách câu</Chip>
              <Chip on={stressed} onClick={() => setStressed(!stressed)} title="Làm nổi những từ mang nội dung, thường được nói nhấn">
                Từ nhấn
              </Chip>
              <IconButton
                label="Phím tắt"
                aria-expanded={keysShown}
                on={keysShown}
                onClick={() => setKeysShown(!keysShown)}
                className="ml-auto pointer-coarse:hidden"
              >
                <Keyboard aria-hidden="true" className="h-4 w-4" />
              </IconButton>
            </div>
            {keysShown && (
              <KeyHints
                hints={[
                  ['Ctrl / Space', 'phát, dừng'],
                  ['← →', 'đổi câu'],
                  ['R', 'nghe lại'],
                  ['L', 'lặp'],
                  ['T', 'dịch'],
                  ['H', 'ẩn chữ'],
                  ['S', 'danh sách câu'],
                  ['N', 'lưu cụm'],
                ]}
              />
            )}
          </div>,
          below
        )}

      {listShown ? (
        <LineList lines={lines} active={active < 0 ? null : (pinned ?? active)} hidden={hidden} stressed={stressed} onSelect={select} />
      ) : (
        // Tells the layout around the player to give the video the free width.
        <span hidden data-list-hidden />
      )}
    </>
  );
}

const LineList = memo(function LineList({
  lines,
  active,
  hidden,
  stressed,
  onSelect,
}: {
  lines: VideoLine[];
  active: number | null;
  hidden: boolean;
  stressed: boolean;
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
      className="relative max-h-[50vh] lg:max-h-[70vh] divide-y divide-slate-800/60 overflow-y-auto overscroll-contain rounded-2xl border border-slate-800 bg-slate-900"
    >
      {lines.map((line, at) => (
        <Row key={at} line={line} index={at} active={at === active} hidden={hidden} stressed={stressed} onSelect={onSelect} />
      ))}
    </ol>
  );
});

const Row = memo(function Row({
  line,
  index,
  active,
  hidden,
  stressed,
  onSelect,
}: {
  line: VideoLine;
  index: number;
  active: boolean;
  hidden: boolean;
  stressed: boolean;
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
          {hidden ? <span className="text-slate-500">{'•'.repeat(Math.min(24, Math.ceil(line.text.length / 3)))}</span> : stressed ? <StressedText text={line.text} /> : line.text}
        </span>
      </button>
    </li>
  );
});
