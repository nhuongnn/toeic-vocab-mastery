'use client';

import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { DevItem } from '@/types/dev-english';
import { getDevItem } from '@/data/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { answerCard, startDeck, type FlipDeck } from '@/lib/dev-english/flip-deck';
import { splitExample } from '@/lib/dev-english/text';
import { Panel, PrimaryButton, SecondaryButton } from './ui';

interface Props {
  deck: FlipDeck;
  onChange: (deck: FlipDeck) => void;
  onClose: () => void;
}

/** Vietnamese on the front, English on the back. The learner says it aloud and grades themselves. */
export function FlipCards({ deck, onChange, onClose }: Props) {
  const topRef = useRef<HTMLDivElement>(null);
  const item = getDevItem(deck.queue[0] ?? '');

  // The list this replaces can be scrolled far down. The braces matter: newer browsers return a promise
  // from scrollIntoView, and React would call it as a cleanup function.
  useEffect(() => {
    topRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  return (
    <div ref={topRef} className="scroll-mt-24 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-100">Lật thẻ</h1>
        <p className="text-sm text-slate-400" role="status">
          Đã nhớ {deck.total - deck.queue.length}/{deck.total} cụm
        </p>
      </div>
      {item ? (
        <>
          <Card key={deck.answered} item={item} onAnswer={(remembered) => onChange(answerCard(deck, remembered))} />
          <button type="button" onClick={onClose} className="py-2 text-sm font-medium text-slate-400 underline hover:text-slate-200">
            Dừng và về danh sách
          </button>
        </>
      ) : (
        <Summary deck={deck} onRetry={() => onChange(startDeck(deck.missed))} onClose={onClose} />
      )}
    </div>
  );
}

function Card({ item, onAnswer }: { item: DevItem; onAnswer: (remembered: boolean) => void }) {
  const { speak, stop } = useSpeech();
  const [flipped, setFlipped] = useState(false);
  const { full, before, target, after } = splitExample(item.example);

  const flip = () => {
    setFlipped(true);
    speak(full, 'en-US', 1);
  };

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const element = event.target instanceof Element ? event.target : null;
    if (element?.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.code === 'Space') {
      // A focused button already reacts to Space by itself.
      if (element?.closest('button, a, summary')) return;
      event.preventDefault();
      if (flipped) speak(full, 'en-US', 1);
      else flip();
      return;
    }
    // While text is selected, the number keys belong to the translate menu.
    if (!flipped || window.getSelection()?.toString().trim()) return;
    if (event.key === '1') onAnswer(false);
    if (event.key === '2') onAnswer(true);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  useEffect(() => stop, [stop]);

  if (!flipped) {
    return (
      <button
        type="button"
        autoFocus
        onClick={flip}
        className="flex min-h-72 w-full flex-col items-center justify-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
      >
        <span className="text-2xl font-bold text-slate-100">{item.meaningVi}</span>
        <span className="text-lg leading-relaxed text-slate-300">{item.exampleVi}</span>
        <span className="text-sm text-slate-400">Nói cả câu bằng tiếng Anh, rồi bấm để lật thẻ.</span>
      </button>
    );
  }

  return (
    <div className="space-y-4">
      <Panel className="flex min-h-72 flex-col items-center justify-center gap-3 text-center">
        <p className="text-2xl font-bold text-slate-100" lang="en">
          {item.text}
        </p>
        <p className="text-lg leading-relaxed text-slate-200" lang="en">
          {before}
          <strong className="text-indigo-400">{target}</strong>
          {after}
        </p>
        <p className="text-sm leading-relaxed text-slate-400">{item.useWhenVi}</p>
        {item.soundsLikeVi && <p className="text-sm leading-relaxed text-slate-400">{item.soundsLikeVi}</p>}
        <SecondaryButton autoFocus onClick={() => speak(full, 'en-US', 1)}>
          <Volume2 className="h-4 w-4" /> Nghe lại
        </SecondaryButton>
      </Panel>
      <div className="grid grid-cols-2 gap-3">
        <SecondaryButton className="min-h-14" onClick={() => onAnswer(false)}>
          Chưa nhớ
        </SecondaryButton>
        <PrimaryButton className="min-h-14" onClick={() => onAnswer(true)}>
          Nhớ rồi
        </PrimaryButton>
      </div>
      <p className="hidden text-center text-sm text-slate-400 sm:block">Phím tắt: 1 là chưa nhớ, 2 là nhớ rồi, Space để nghe lại.</p>
    </div>
  );
}

function Summary({ deck, onRetry, onClose }: { deck: FlipDeck; onRetry: () => void; onClose: () => void }) {
  const missed = deck.missed.map(getDevItem).filter((item): item is DevItem => item !== undefined);
  return (
    <Panel className="space-y-4">
      <p className="text-base text-slate-200">
        {missed.length === 0
          ? `Xong. Bạn nhớ ngay cả ${deck.total} cụm.`
          : `Xong. Bạn nhớ ngay ${deck.total - missed.length}/${deck.total} cụm. Những cụm phải lật lại:`}
      </p>
      {missed.length > 0 && (
        <ul className="space-y-1 text-base">
          {missed.map((item) => (
            <li key={item.id} className="text-slate-400">
              <strong className="text-slate-100" lang="en">
                {item.text}
              </strong>
              : {item.meaningVi}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        {missed.length > 0 && <PrimaryButton onClick={onRetry}>Luyện lại {missed.length} cụm này</PrimaryButton>}
        <SecondaryButton onClick={onClose}>Về danh sách</SecondaryButton>
      </div>
    </Panel>
  );
}
