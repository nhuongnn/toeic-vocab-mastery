import React from 'react';
import { LoaderCircle, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { VOICES, type SpokenLanguage } from '@/lib/dev-english/blog/speech';
import { IconButton } from '../video/controls';
import { RATES, type ReadAloud } from './useReadAloud';

/** The player, under the row of views. Only there while an article is read aloud. */
export function ReadAloudBar({ reader, lang }: { reader: ReadAloud; lang: SpokenLanguage }) {
  const { status, position, count, rate, notice, chosen } = reader;
  if (status === 'idle') return notice && <p role="alert" className="text-sm text-rose-400">{notice}</p>;
  const isRunning = status !== 'paused';
  return (
    <div role="group" aria-label="Đọc thành tiếng" className="space-y-1 rounded-xl border border-slate-800 bg-slate-900 px-2 py-1">
      <div className="flex flex-wrap items-center gap-1">
        <IconButton label="Đoạn trước" onClick={reader.previous}><SkipBack aria-hidden="true" className="h-4 w-4" /></IconButton>
        <IconButton label={isRunning ? 'Tạm dừng' : 'Đọc tiếp'} on onClick={isRunning ? reader.pause : reader.resume}>
          {status === 'loading' && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
          {status === 'playing' && <Pause aria-hidden="true" className="h-4 w-4" />}
          {status === 'paused' && <Play aria-hidden="true" className="h-4 w-4" />}
        </IconButton>
        <IconButton label="Đoạn sau" disabled={position >= count - 1} onClick={reader.next}><SkipForward aria-hidden="true" className="h-4 w-4" /></IconButton>
        <p role="status" className="min-w-0 flex-1 truncate px-1 text-xs tabular-nums text-slate-400">
          {status === 'loading' ? 'Đang tải giọng đọc…' : `Đoạn ${position + 1}/${count}`}
        </p>
        {/* A line of its own on phones, where the row is full. */}
        <select
          aria-label="Giọng đọc"
          title="Giọng đọc"
          value={chosen[lang].id}
          onChange={(event) => reader.setVoice(lang, event.target.value)}
          className="order-last h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-500 pointer-coarse:h-10 sm:order-none sm:w-auto"
        >
          {VOICES[lang].map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <IconButton label={`Tốc độ đọc ${rate}x`} hint="bấm để đổi" onClick={() => reader.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])} className="px-2 tabular-nums">
          {rate}x
        </IconButton>
        <IconButton label="Tắt đọc" onClick={reader.stop}><X aria-hidden="true" className="h-4 w-4" /></IconButton>
      </div>
      {notice && <p role="alert" className="px-1 pb-1 text-xs text-slate-300">{notice}</p>}
    </div>
  );
}
