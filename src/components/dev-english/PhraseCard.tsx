import React from 'react';
import { Volume2 } from 'lucide-react';
import type { DevItem } from '@/types/dev-english';
import { splitExample } from '@/lib/dev-english/text';

interface Props {
  item: DevItem;
  onListen: (sentence: string) => void;
  /** Extra line at the bottom, such as how well the phrase is known. */
  children?: React.ReactNode;
}

export function PhraseCard({ item, onListen, children }: Props) {
  const { full, before, target, after } = splitExample(item.example);
  return (
    <li className="flex gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <button
        type="button"
        aria-label={`Nghe: ${full}`}
        onClick={() => onListen(full)}
        className="h-11 w-11 shrink-0 rounded-xl border border-slate-700 bg-slate-800 p-3 text-indigo-400 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-500"
      >
        <Volume2 className="h-full w-full" />
      </button>
      <div className="min-w-0 space-y-1">
        <p className="text-base text-slate-100">
          <strong lang="en">{item.text}</strong>
          <span className="text-slate-400">: {item.meaningVi}</span>
        </p>
        <p className="text-base text-slate-200" lang="en">
          {before}
          <strong className="text-indigo-400">{target}</strong>
          {after}
        </p>
        <p className="text-sm leading-relaxed text-slate-400">{item.useWhenVi}</p>
        {item.soundsLikeVi && <p className="text-sm leading-relaxed text-slate-400">{item.soundsLikeVi}</p>}
        {children}
      </div>
    </li>
  );
}
