'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Volume2 } from 'lucide-react';
import type { VideoLine, VideoNoteKind, VideoTranscript } from '@/types/dev-english';
import {
  findGrammar,
  findPhrases,
  findRepeated,
  type FoundPhrase,
  type Occurrence,
} from '@/lib/dev-english/video/insights';
import { splitWords } from '@/lib/dev-english/video/notes';
import { readAllTranscripts } from '@/lib/dev-english/video/transcript-store';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { SecondaryButton } from '../ui';
import { NoteForm } from './NoteForm';
import type { VideoPlayer } from './useVideoPlayer';

interface Props {
  player: VideoPlayer;
  videoId: string;
  videoTitle: string;
  lines: VideoLine[];
}

const MAX_EXAMPLES = 6;
const MAX_ROWS = 12;
/** Enough to see what keeps coming back, without reading months of videos each time. */
const MAX_OTHER_VIDEOS = 30;

/** In how many other watched videos each phrase or structure occurs, by its key. */
type SeenElsewhere = Map<string, number>;

const seenCache = new Map<string, string[]>();

function listKeys({ videoId, lines }: VideoTranscript): string[] {
  const known = seenCache.get(videoId);
  if (known) return known;
  const phrases = findPhrases(lines);
  const keys = [...phrases, ...findRepeated(lines, phrases)].map(({ text }) => text);
  keys.push(...findGrammar(lines).map(({ id }) => `grammar:${id}`));
  seenCache.set(videoId, keys);
  return keys;
}

function useSeenElsewhere(videoId: string): SeenElsewhere {
  const [seen, setSeen] = useState<SeenElsewhere>(() => new Map());
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const counts: SeenElsewhere = new Map();
      const others = (await readAllTranscripts()).filter((entry) => entry.videoId !== videoId).slice(-MAX_OTHER_VIDEOS);
      for (const other of others) {
        for (const key of listKeys(other)) counts.set(key, (counts.get(key) ?? 0) + 1);
        // A long video takes most of a second: let the page breathe in between.
        await new Promise((resolve) => setTimeout(resolve));
        if (cancelled) return;
      }
      setSeen(counts);
    })();
    return () => {
      cancelled = true;
    };
  }, [videoId]);
  return seen;
}

export function Insights({ player, videoId, videoTitle, lines }: Props) {
  const { phrases, grammar, repeated } = useMemo(() => {
    const found = findPhrases(lines);
    return { phrases: found, grammar: findGrammar(lines), repeated: findRepeated(lines, found) };
  }, [lines]);
  const seen = useSeenElsewhere(videoId);
  // Something met in several videos is worth more than something one speaker keeps saying.
  const rank = (items: FoundPhrase[]) =>
    [...items].sort((a, b) => (seen.get(b.text) ?? 0) - (seen.get(a.text) ?? 0) || b.found.length - a.found.length);
  const shared = { player, videoId, videoTitle, lines };

  return (
    <div className="space-y-8">
      <Group title="Cụm hay dùng khi nói" note="Những cụm dev hay nói, có trong video này. Mở ra để nghe từng chỗ và lưu lại.">
        {rank(phrases).map((phrase) => (
          <Entry key={phrase.text} {...shared} kind="phrase" title={phrase.text} meaningVi={phrase.meaningVi} noteVi={phrase.useWhenVi} found={phrase.found} others={seen.get(phrase.text) ?? 0} />
        ))}
      </Group>
      <Group title="Ngữ pháp lặp lại" note="Cấu trúc tìm bằng mẫu câu, nên đôi khi có chỗ nhận nhầm.">
        {grammar.map((entry) => (
          <Entry key={entry.id} {...shared} kind="grammar" title={entry.titleVi} meaningVi={entry.form} noteVi={entry.useVi} found={entry.found} others={seen.get(`grammar:${entry.id}`) ?? 0} />
        ))}
      </Group>
      <Group title="Từ được nhắc nhiều" note="Từ ngoài nhóm quá quen thuộc, xuất hiện ít nhất 3 lần. Biết trước vài từ này sẽ dễ theo dõi hơn.">
        {rank(repeated).map((phrase) => (
          <Entry key={phrase.text} {...shared} kind="phrase" title={phrase.text} found={phrase.found} others={seen.get(phrase.text) ?? 0} />
        ))}
      </Group>
    </div>
  );
}

function Group({ title, note, children }: { title: string; note: string; children: React.ReactNode[] }) {
  const [all, setAll] = useState(false);
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-slate-100">{title}</h2>
        <p className="text-sm leading-relaxed text-slate-400">{note}</p>
      </div>
      {children.length === 0 ? (
        <p className="text-sm text-slate-400">Không tìm thấy gì trong video này.</p>
      ) : (
        <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          {all ? children : children.slice(0, MAX_ROWS)}
        </ul>
      )}
      {!all && children.length > MAX_ROWS && (
        <button type="button" onClick={() => setAll(true)} className="py-1 text-sm font-medium text-indigo-400 underline">
          Xem cả {children.length} mục
        </button>
      )}
    </section>
  );
}

interface EntryProps extends Props {
  kind: VideoNoteKind;
  title: string;
  meaningVi?: string;
  noteVi?: string;
  found: Occurrence[];
  others: number;
}

function Entry({ player, videoId, videoTitle, lines, kind, title, meaningVi, noteVi, found, others }: EntryProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState<number | null>(null);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-slate-100" lang={kind === 'phrase' ? 'en' : undefined}>{title}</span>
          {meaningVi && <span className="block text-sm text-slate-400">{meaningVi}</span>}
        </span>
        <span className="shrink-0 text-right text-sm text-slate-400">
          {found.length} lần
          {others > 0 && <span className="block">và {others} video khác</span>}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          {noteVi && <p className="text-sm leading-relaxed text-slate-300">{noteVi}</p>}
          <ul className="space-y-3">
            {found.slice(0, MAX_EXAMPLES).map((place, at) => {
              const line = lines[place.line];
              const words = splitWords(line.text);
              return (
                <li key={at} className="space-y-2">
                  <p className="text-base leading-relaxed text-slate-200" lang="en">
                    {words.slice(0, place.from).join(' ')}{' '}
                    <strong className="text-indigo-400">{words.slice(place.from, place.to).join(' ')}</strong>{' '}
                    {words.slice(place.to).join(' ')}
                  </p>
                  {saving === at ? (
                    <NoteForm
                      videoId={videoId}
                      videoTitle={videoTitle}
                      line={line}
                      start={{ kind, from: place.from, to: place.to, meaningVi: kind === 'phrase' ? meaningVi : undefined, useWhenVi: kind === 'phrase' ? noteVi : title }}
                      onClose={() => setSaving(null)}
                    />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <SecondaryButton disabled={!player.ready} onClick={() => player.playRange(line.start, line.end)}>
                        <Volume2 className="h-4 w-4" /> Nghe ở {formatTime(line.start)}
                      </SecondaryButton>
                      <SecondaryButton onClick={() => setSaving(at)}>Lưu</SecondaryButton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </li>
  );
}
