'use client';

import React, { useState } from 'react';
import type { VideoExplanation, VideoLine, VideoNoteKind } from '@/types/dev-english';
import { useAuth } from '@/contexts/AuthContext';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useTranslate } from '@/hooks/useTranslate';
import { getGuestId } from '@/lib/ai/guest-id';
import { cardId } from '@/lib/dev-english/progress';
import { createNote, getTarget, saveNote, splitWords } from '@/lib/dev-english/video/notes';
import { PrimaryButton, SecondaryButton, Verdict, inputClass } from '../ui';

export interface NoteStart {
  kind: VideoNoteKind;
  from: number;
  to: number;
  meaningVi?: string;
  useWhenVi?: string;
}

interface Props {
  videoId: string;
  videoTitle: string;
  line: VideoLine;
  /** Words picked in advance, when the note starts from a suggestion. */
  start?: NoteStart;
  onClose: () => void;
}

/** Pick words in a sentence, write what they mean, and they come back in the reviews from tomorrow. */
export function NoteForm({ videoId, videoTitle, line, start, onClose }: Props) {
  const { user } = useAuth();
  const { translate } = useTranslate();
  const { update } = useDevEnglishProgress();
  const [range, setRange] = useState(() => (start ? { from: start.from, to: start.to } : null));
  const [meaningVi, setMeaningVi] = useState(start?.meaningVi ?? '');
  const [useWhenVi, setUseWhenVi] = useState(start?.useWhenVi ?? '');
  const [exampleVi, setExampleVi] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState<'queued' | 'waiting' | null>(null);
  const words = splitWords(line.text);
  const target = range ? getTarget(line.text, range.from, range.to) : '';

  /** One tap picks a word, a second tap elsewhere stretches the choice up to there. */
  const pick = (at: number) =>
    setRange((current) => {
      if (!current) return { from: at, to: at + 1 };
      const inside = at >= current.from && at < current.to;
      if (inside) return current.to - current.from === 1 ? null : { from: at, to: at + 1 };
      return { from: Math.min(current.from, at), to: Math.max(current.to, at + 1) };
    });

  const suggest = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/dev-english/videos/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phrase: target,
          sentence: line.text,
          userId: user?.id,
          userEmail: user?.email,
          guestId: user ? undefined : getGuestId(),
        }),
      });
      const data = (await res.json()) as VideoExplanation & { error?: string };
      if (!res.ok) throw new Error(data.error);
      // What the learner has written stays.
      setMeaningVi((current) => current.trim() || data.meaningVi);
      setUseWhenVi((current) => current.trim() || data.useWhenVi);
      setExampleVi((current) => current.trim() || data.exampleVi);
    } catch (err) {
      const reason = (err instanceof Error && err.message) || 'AI chưa trả lời.';
      try {
        const [meaning, sentence] = await Promise.all([translate(target), translate(line.text)]);
        setMeaningVi((current) => current.trim() || meaning.translatedText);
        setExampleVi((current) => current.trim() || sentence.translatedText);
        setMessage(`${reason} Đã dùng bản dịch máy, bạn nên đọc lại.`);
      } catch {
        setMessage(`${reason} Dịch máy cũng không chạy được, bạn tự ghi nghĩa nhé.`);
      }
    } finally {
      setLoading(false);
    }
  };

  const save = () => {
    if (!range) return;
    const note = createNote({ kind: start?.kind ?? 'phrase', videoId, videoTitle, line, ...range, meaningVi, useWhenVi, exampleVi });
    let queued = false;
    update((current) => {
      const next = saveNote(current, note);
      queued = next.cards[cardId(note.id)] !== undefined;
      return next;
    });
    setSaved(queued ? 'queued' : 'waiting');
  };

  if (saved) {
    return (
      <Verdict ok>
        <p>
          Đã lưu <strong lang="en">{target}</strong>.{' '}
          {saved === 'queued'
            ? 'Mục này vào bộ ôn, bắt đầu từ ngày mai.'
            : 'Bạn đang có hơn 30 thẻ đến hạn, nên mục này chưa vào bộ ôn. Thêm sau ở trang Sổ ghi.'}
        </p>
        <button type="button" onClick={onClose} className="mt-2 py-1 font-medium text-indigo-400 underline">
          Đóng
        </button>
      </Verdict>
    );
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-slate-700 bg-slate-950 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="space-y-2">
        <p className="text-sm text-slate-400">Chạm từ đầu, rồi chạm từ cuối của cụm muốn lưu.</p>
        <div className="flex flex-wrap gap-1.5" lang="en">
          {words.map((word, at) => {
            const chosen = range !== null && at >= range.from && at < range.to;
            return (
              <button
                key={at}
                type="button"
                aria-pressed={chosen}
                onClick={() => pick(at)}
                className={`min-h-9 rounded-lg px-2.5 py-1 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                  chosen ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {word}
              </button>
            );
          })}
        </div>
      </div>

      <SecondaryButton disabled={!target || loading} onClick={() => void suggest()}>
        {loading ? 'Đang hỏi AI…' : 'Điền nghĩa bằng AI'}
      </SecondaryButton>
      {message && <p role="status" className="text-sm text-slate-400">{message}</p>}

      <Field label="Nghĩa của cụm" value={meaningVi} onChange={setMeaningVi} />
      <Field label="Nghĩa cả câu (khi ôn, bạn nhìn câu này để gõ lại cụm)" value={exampleVi} onChange={setExampleVi} />
      <Field label="Dùng khi nào (không bắt buộc)" value={useWhenVi} onChange={setUseWhenVi} />

      <div className="flex flex-wrap gap-3">
        <PrimaryButton type="submit" disabled={!target || !meaningVi.trim() || !exampleVi.trim()}>
          Lưu vào sổ
        </PrimaryButton>
        <SecondaryButton onClick={onClose}>Huỷ</SecondaryButton>
      </div>
    </form>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-slate-300">{label}</span>
      <input className={inputClass} value={value} maxLength={600} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
