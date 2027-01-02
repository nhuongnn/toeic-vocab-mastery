'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Trash2, Volume2 } from 'lucide-react';
import type { VideoNote } from '@/types/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useSpeech } from '@/hooks/useSpeech';
import { cardId, getItemStatus, introduceItem } from '@/lib/dev-english/progress';
import { getListenHref, isEpisodeId } from '@/lib/dev-english/podcast/episodes';
import { deleteNote } from '@/lib/dev-english/video/notes';
import { splitExample } from '@/lib/dev-english/text';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { SecondaryButton } from '../ui';

interface Props {
  notes: VideoNote[];
  /** Plays the original sentence on this page. Without it, a link opens the video there. */
  onPlay?: (note: VideoNote) => void;
}

const STATUS = { new: 'Chưa vào bộ ôn', learning: 'Đang học', known: 'Đã thuộc' };

export function NoteList({ notes, onPlay }: Props) {
  const { progress, update } = useDevEnglishProgress();
  const { speak } = useSpeech();
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      {notes.map((note) => {
        const { full, before, target, after } = splitExample(note.example);
        return (
          <li key={note.id} className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="text-lg font-semibold text-slate-100" lang="en">{note.text}</p>
              <p className="text-sm text-slate-400">
                {note.kind === 'grammar' ? 'Ngữ pháp, ' : ''}
                {STATUS[getItemStatus(progress, note.id)]}
              </p>
            </div>
            <p className="text-base text-slate-300">{note.meaningVi}</p>
            {note.useWhenVi && <p className="text-sm text-slate-400">{note.useWhenVi}</p>}
            <p className="text-base leading-relaxed text-slate-200" lang="en">
              {before}
              <strong className="text-indigo-400">{target}</strong>
              {after}
            </p>
            <p className="text-sm text-slate-400">{note.exampleVi}</p>
            <div className="flex flex-wrap items-center gap-2">
              {onPlay ? (
                <SecondaryButton onClick={() => onPlay(note)}>
                  <Volume2 className="h-4 w-4" /> Nghe câu gốc
                </SecondaryButton>
              ) : (
                <>
                  <SecondaryButton onClick={() => speak(full, 'en-US', 1)}>
                    <Volume2 className="h-4 w-4" /> Giọng máy
                  </SecondaryButton>
                  <Link
                    href={isEpisodeId(note.videoId) ? getListenHref(note.videoId, note.start) : `/dev-english/videos/watch?v=${note.videoId}&t=${Math.floor(note.start)}`}
                    className="px-2 py-2 text-sm font-medium text-indigo-400 underline"
                  >
                    {note.videoTitle || 'Mở câu gốc'}, {formatTime(note.start)}
                  </Link>
                </>
              )}
              {!progress.cards[cardId(note.id)] && (
                <SecondaryButton onClick={() => update((current) => introduceItem(current, note.id, false))}>
                  Đưa vào bộ ôn
                </SecondaryButton>
              )}
              {confirming === note.id ? (
                <>
                  <SecondaryButton
                    onClick={() => {
                      update((current) => deleteNote(current, note.id));
                      setConfirming(null);
                    }}
                  >
                    Xoá cả thẻ ôn
                  </SecondaryButton>
                  <SecondaryButton onClick={() => setConfirming(null)}>Giữ lại</SecondaryButton>
                </>
              ) : (
                <SecondaryButton aria-label={`Xoá ${note.text}`} onClick={() => setConfirming(note.id)}>
                  <Trash2 className="h-4 w-4" />
                </SecondaryButton>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
