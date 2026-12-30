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
/** Seconds of silence after each stop in step mode. 0 waits for the learner. */
const RESTS = [0, 1, 2, 3, 5, 8, 10, 15, 20, 30];
const STEP_KEY = 'dev_english_video_step';
/** How many sentences are played before each stop in step mode. */
const STEP_SIZES = [1, 2, 3, 4, 5, 6, 8, 10];

/** The stored number, or the first choice when there is none. */
function readChoice(key: string, choices: number[]): number {
  try {
    const stored = Number(localStorage.getItem(key));
    return choices.includes(stored) ? stored : choices[0];
  } catch {
    return choices[0];
  }
}

function storeChoice(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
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
  const [rest, setRest] = useState(() => readChoice(REST_KEY, RESTS));
  const [stepSize, setStepSize] = useState(() => readChoice(STEP_KEY, STEP_SIZES));
  /** The sentences played together in step mode, by index. */
  const [group, setGroup] = useState<{ first: number; last: number } | null>(null);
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

  const lastIndex = lines.length - 1;
  /** The group the shown sentence is in, or the one that would start with it. */
  const shownGroup =
    group && group.first <= shown && shown <= group.last ? group : { first: shown, last: Math.min(shown + stepSize - 1, lastIndex) };

  const playLine = useCallback(
    (at: number) => {
      const next = lines[at];
      if (!next) return;
      setHeld(false);
      if (looping) player.playRange(next.start, next.end, { loop: true, tight: stepping });
      else if (stepping) {
        const last = Math.min(at + stepSize - 1, lines.length - 1);
        setGroup({ first: at, last });
        player.playRange(next.start, lines[last].end, { tight: true });
      } else player.playFrom(next.start);
    },
    [lines, looping, stepping, stepSize, player]
  );
  /** Plays from a sentence of the shown group to the end of that group. */
  const playGroupFrom = (at: number) => {
    setHeld(false);
    setGroup(shownGroup);
    player.playRange(lines[at].start, lines[shownGroup.last].end, { tight: true });
  };
  /** An open tool and a loop are about one sentence only. */
  const inGroups = stepping && !looping && pinned === null;
  const replay = () => {
    if (inGroups) return playGroupFrom(shownGroup.first);
    setHeld(false);
    player.playRange(shownLine.start, shownLine.end, { loop: looping, tight: stepping });
  };
  const resting =
    inGroups && rest > 0 && !held && !player.playing && index < lastIndex && player.isRangeOver();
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
    else if (stepping && player.isRangeOver()) playLine(Math.min(index + 1, lastIndex));
    else if (inGroups) playGroupFrom(index);
    else if (looping) replay();
    else player.play();
  };
  /** Lets the video play on to the end of a new group that starts with the shown sentence. */
  const stopAfterGroup = (size: number) => {
    const last = Math.min(shown + size - 1, lastIndex);
    setGroup({ first: shown, last });
    player.stopAfter(shownLine.start, lines[last].end);
  };
  const changeStepSize = (size: number) => {
    setStepSize(size);
    storeChoice(STEP_KEY, size);
    if (player.playing && inGroups) stopAfterGroup(size);
    else setGroup(null);
  };
  const toggleLoop = () => {
    setLooping(!looping);
    if (!looping) player.playRange(shownLine.start, shownLine.end, { loop: true });
    else if (player.playing && stepping) stopAfterGroup(pinned === null ? stepSize : 1);
    else if (player.playing) player.play();
  };
  const toggleStepping = () => {
    setStepping(!stepping);
    setGroup(null);
    // A video that stands still must not start by itself.
    setHeld(!player.playing);
    // A loop goes on until it is turned off, and an open tool plays its own sentence.
    if (!player.playing || looping || pinned !== null) return;
    if (!stepping) stopAfterGroup(stepSize);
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

  const replayCount = inGroups ? shownGroup.last - shownGroup.first + 1 : 1;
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
                <IconButton {...keepFocus} label={replayCount > 1 ? `Nghe lại ${replayCount} câu` : 'Nghe lại câu'} hint="R" onClick={replay}>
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
              <Chip on={stepping} onClick={toggleStepping} title={stepSize > 1 ? `Dừng sau mỗi ${stepSize} câu` : 'Dừng sau mỗi câu'}>Từng câu</Chip>
              {stepping && (
                <>
                  <StepSelect
                    label="Số câu mỗi lần phát"
                    title="Phát bao nhiêu câu rồi dừng"
                    value={stepSize}
                    choices={STEP_SIZES}
                    format={(count) => `Dừng sau ${count} câu`}
                    disabled={looping}
                    onChange={changeStepSize}
                  />
                  <StepSelect
                    label="Nghỉ sau mỗi lần dừng"
                    title="Nghỉ bao lâu rồi tự phát tiếp"
                    value={rest}
                    choices={RESTS}
                    format={(seconds) => (seconds ? `Nghỉ ${seconds} giây` : 'Chờ bấm Phát')}
                    disabled={looping}
                    onChange={(seconds) => {
                      setRest(seconds);
                      storeChoice(REST_KEY, seconds);
                    }}
                  />
                </>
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

/** A setting of step mode. Has no effect while one sentence is looped. */
function StepSelect({
  label,
  title,
  value,
  choices,
  format,
  disabled,
  onChange,
}: {
  label: string;
  title: string;
  value: number;
  choices: number[];
  format: (choice: number) => string;
  disabled: boolean;
  onChange: (choice: number) => void;
}) {
  return (
    <select
      aria-label={label}
      title={disabled ? 'Chưa có tác dụng khi đang lặp câu' : title}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        onChange(Number(event.target.value));
        // Gives the keys back to the player.
        event.target.blur();
      }}
      className="h-7 rounded-full border border-slate-700 bg-slate-900 px-2 text-xs font-medium text-slate-300 pointer-coarse:h-9 disabled:cursor-not-allowed disabled:opacity-40 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
    >
      {choices.map((choice) => (
        <option key={choice} value={choice}>{format(choice)}</option>
      ))}
    </select>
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
