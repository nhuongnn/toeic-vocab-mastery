import React, { useState } from 'react';
import { MapPin, Minus, Plus, Volume2 } from 'lucide-react';
import type { VideoLine } from '@/types/dev-english';
import { parseTime, pickLines } from '@/lib/dev-english/video/own-parts';
import { findLineAt, getWordsPerMinute, type VideoPart } from '@/lib/dev-english/video/transcript';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { PrimaryButton } from '../ui';
import { IconButton, SmallButton } from './controls';
import type { VideoPlayer } from './useVideoPlayer';

const DEFAULT_SECONDS = 60;
const LONG_SECONDS = 180;

interface Props {
  player: VideoPlayer;
  lines: VideoLine[];
  onPick: (part: VideoPart) => void;
  onClose: () => void;
}

/** Choose where a part starts and ends, by whole sentences. Shows no text: the part is first heard without it. */
export function PartPicker({ player, lines, onPick, onClose }: Props) {
  const [part, setPart] = useState<VideoPart>(() => {
    const { start } = lines[Math.max(0, findLineAt(lines, player.getPosition()))];
    return pickLines(lines, start, start + DEFAULT_SECONDS);
  });
  const { from, to } = part;
  const start = lines[from].start;
  const end = lines[to - 1].end;

  // Moving one end past the other takes the other along.
  const setFrom = (next: number) => {
    const at = Math.min(Math.max(0, next), lines.length - 1);
    setPart({ from: at, to: Math.max(to, at + 1) });
  };
  const setTo = (next: number) => {
    const at = Math.min(Math.max(1, next), lines.length);
    setPart({ from: Math.min(from, at - 1), to: at });
  };
  const here = () => Math.max(0, findLineAt(lines, player.getPosition()));

  return (
    <form
      className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onPick(part);
      }}
    >
      <div className="space-y-2">
        <Edge
          label="Từ"
          time={start}
          onType={(seconds) => setFrom(pickLines(lines, seconds, seconds).from)}
          onStep={(step) => setFrom(from + step)}
          onHere={() => setFrom(here())}
        />
        <Edge
          label="Đến"
          time={end}
          onType={(seconds) => setTo(pickLines(lines, 0, seconds).to)}
          onStep={(step) => setTo(to + step)}
          onHere={() => setTo(here() + 1)}
        />
      </div>
      <p role="status" className="text-sm text-slate-400">
        Dài {formatTime(end - start)}, {to - from} câu, {getWordsPerMinute(lines.slice(from, to))} từ/phút.
        {end - start > LONG_SECONDS && ' Đoạn hơi dài, nên chọn 1–2 phút để nghe lại được nhiều lần.'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <PrimaryButton type="submit">Luyện đoạn này</PrimaryButton>
        <SmallButton disabled={!player.ready} onClick={() => (player.playing ? player.pause() : player.playRange(start, end))}>
          <Volume2 aria-hidden="true" className="h-4 w-4" /> {player.playing ? 'Dừng' : 'Nghe thử'}
        </SmallButton>
        <SmallButton onClick={onClose}>Huỷ</SmallButton>
      </div>
    </form>
  );
}

function Edge({
  label,
  time,
  onType,
  onStep,
  onHere,
}: {
  label: string;
  time: number;
  onType: (seconds: number) => void;
  onStep: (step: 1 | -1) => void;
  onHere: () => void;
}) {
  /** What is being typed. Null while the field shows the chosen time. */
  const [typed, setTyped] = useState<string | null>(null);
  const use = () => {
    const seconds = typed === null ? null : parseTime(typed);
    if (seconds !== null) onType(seconds);
    setTyped(null);
  };
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <span className="w-7 shrink-0 text-sm text-slate-400">{label}</span>
      <IconButton label="Lùi một câu" onClick={() => onStep(-1)}>
        <Minus aria-hidden="true" className="h-4 w-4" />
      </IconButton>
      <input
        aria-label={`${label}, phút:giây`}
        value={typed ?? formatTime(time)}
        onChange={(event) => setTyped(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={use}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || typed === null) return;
          // The first Enter takes the time, the next one starts the practice.
          event.preventDefault();
          use();
        }}
        autoComplete="off"
        className="h-9 w-16 min-w-0 rounded-lg border border-slate-700 bg-slate-950 text-center text-base tabular-nums text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
      />
      <IconButton label="Tiến một câu" onClick={() => onStep(1)}>
        <Plus aria-hidden="true" className="h-4 w-4" />
      </IconButton>
      <SmallButton onClick={onHere} title="Lấy câu đang phát trong video" className="ml-auto">
        <MapPin aria-hidden="true" className="hidden h-4 w-4 sm:block" /> Tại đây
      </SmallButton>
    </div>
  );
}
