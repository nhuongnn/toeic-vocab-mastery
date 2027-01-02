import React, { useEffect, useRef, useState } from 'react';
import { Repeat } from 'lucide-react';
import { IconButton, Segments } from './controls';
import type { EngineProblem, FileSource, MediaInfo } from './engines';
import { useVideoPlayer, type VideoPlayer } from './useVideoPlayer';

const RATES = [0.75, 1, 1.25].map((rate) => ({ id: rate, label: `${String(rate).replace('.', ',')}x` }));
const SAVE_EVERY_MS = 5000;

/** The player with its controls on one side, and what is done with the video or episode on the other. */
export function PlayerArea({
  videoId,
  source,
  info,
  startAt,
  pad,
  onTime,
  actions,
  error,
  problems,
  link,
  hostClass = 'aspect-video bg-black',
  children,
}: {
  videoId: string;
  /** Without a file, YouTube's player is used. */
  source: FileSource | null;
  info: MediaInfo;
  startAt: number;
  pad: number;
  onTime: (time: number) => void;
  /** Shown at the end of the bar under the player. */
  actions: React.ReactNode;
  error: string | null;
  problems: Record<EngineProblem, string>;
  /** The page to go to when it cannot be played here. */
  link: { href: string; label: string };
  /** Shape of the player. */
  hostClass?: string;
  /** `below` is the place under the player, for controls that belong next to it. */
  children: (player: VideoPlayer, below: HTMLElement | null) => React.ReactNode;
}) {
  const { hostRef, player } = useVideoPlayer(videoId, source, startAt, info, pad);
  const [below, setBelow] = useState<HTMLElement | null>(null);
  const onTimeRef = useRef(onTime);
  useEffect(() => {
    onTimeRef.current = onTime;
  });

  const { playing, getPosition } = player;
  useEffect(() => {
    if (!playing) return;
    const save = () => onTimeRef.current(getPosition());
    const timer = setInterval(save, SAVE_EVERY_MS);
    return () => {
      clearInterval(timer);
      save();
    };
  }, [playing, getPosition]);

  return (
    // Without the list of sentences there is one column, as wide as the window's height allows with the controls in sight.
    <div className="group/study grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:has-[[data-list-hidden]]:mx-auto lg:has-[[data-list-hidden]]:max-w-[max(48rem,calc((100dvh-20rem)*16/9))] lg:has-[[data-list-hidden]]:grid-cols-1">
      <div className="space-y-2 lg:sticky lg:top-20 lg:group-has-[[data-list-hidden]]/study:static">
        <div ref={hostRef} className={`relative w-full overflow-hidden rounded-2xl [&_iframe]:h-full [&_iframe]:w-full ${hostClass}`} />
        {player.problem && (
          <p role="alert" className="text-sm leading-relaxed text-rose-400">
            {problems[player.problem]}{' '}
            <a href={link.href} target="_blank" rel="noreferrer" className="font-medium underline">{link.label}</a>
          </p>
        )}
        <div ref={setBelow} className="empty:hidden" />
        <div className="flex flex-wrap items-center gap-1">
          <Segments label="Tốc độ" options={RATES} value={player.rate} onChange={player.setRate} />
          <IconButton
            label={source?.soundOnly ? 'Lặp lại từ đầu' : 'Lặp lại video'}
            hint="hết thì phát lại từ đầu"
            aria-pressed={player.repeat}
            on={player.repeat}
            onClick={() => player.setRepeat(!player.repeat)}
            className="ml-1"
          >
            <Repeat aria-hidden="true" className="h-4 w-4" />
          </IconButton>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1">{actions}</div>
        </div>
        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      </div>
      {children(player, below)}
    </div>
  );
}
