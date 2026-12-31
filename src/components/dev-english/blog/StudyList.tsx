import React, { useMemo, useState } from 'react';
import { ChevronDown, Volume2 } from 'lucide-react';
import type { ArticleBlock, StudyItem, StudyKind } from '@/types/dev-english';
import { useSpeech } from '@/hooks/useSpeech';
import { locateItems, toStudyText, type LocatedItem, type StudyPlace } from '@/lib/dev-english/blog/study';
import { IconButton } from '../video/controls';

const GROUPS: { kind: StudyKind; title: string }[] = [
  { kind: 'word', title: 'Từ vựng' },
  { kind: 'phrase', title: 'Cụm từ' },
  { kind: 'pattern', title: 'Cấu trúc câu' },
  { kind: 'grammar', title: 'Ngữ pháp' },
];
const MAX_EXAMPLES = 3;

/** One example for each sentence, and first those that show another form. */
function chooseExamples(places: StudyPlace[]): StudyPlace[] {
  const sentences = new Set<string>();
  const once = places.filter(({ before, target, after }) => {
    const sentence = before + target + after;
    return !sentences.has(sentence) && sentences.add(sentence);
  });
  const forms = new Set<string>();
  const fresh = once.filter(({ target }) => !forms.has(target.toLowerCase()) && forms.add(target.toLowerCase()));
  return [...fresh, ...once.filter((place) => !fresh.includes(place))].slice(0, MAX_EXAMPLES);
}

/** The English worth learning from the article, with the sentences it occurs in. */
export function StudyList({ items, blocks }: { items: StudyItem[]; blocks: ArticleBlock[] }) {
  const located = useMemo(() => locateItems(items, toStudyText(blocks)), [items, blocks]);
  const { speak } = useSpeech();
  if (located.length === 0) return <p className="text-sm text-slate-400">Bài này chưa có mục nào đáng học lại.</p>;
  return (
    <div className="space-y-7">
      <p className="text-sm leading-relaxed text-slate-400">AI chọn những gì người bản xứ hay dùng. Bấm vào từng mục để xem cách dùng và câu trong bài.</p>
      {GROUPS.map(({ kind, title }) => {
        const entries = located.filter((item) => item.kind === kind);
        return (
          entries.length > 0 && (
            <section key={kind} className="space-y-3">
              <h2 className="text-lg font-bold text-slate-100">
                {title} <span className="text-sm font-normal tabular-nums text-slate-400">{entries.length}</span>
              </h2>
              <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                {entries.map((item) => <Entry key={item.title} item={item} speak={(text) => speak(text, 'en-US', 1)} />)}
              </ul>
            </section>
          )
        );
      })}
    </div>
  );
}

function Entry({ item: { kind, title, meaningVi, useVi, places }, speak }: { item: LocatedItem; speak: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  // Every occurrence of a word or phrase is found, but only the places the AI pointed at for the others.
  const isCounted = kind === 'word' || kind === 'phrase';
  return (
    <li>
      <div className="flex items-center pr-2 hover:bg-slate-800/60">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 pr-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
        >
          <span className="min-w-0 flex-1 leading-snug">
            <span className="block text-base font-semibold text-slate-100" lang={kind === 'grammar' ? 'vi' : 'en'}>{title}</span>
            <span className="block text-sm text-slate-400" lang="vi">{meaningVi}</span>
          </span>
          <span className="shrink-0 text-sm tabular-nums text-slate-400">{places.length} {isCounted ? 'lần' : 'ví dụ'}</span>
          <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-slate-500 ${open ? 'rotate-180' : ''}`} />
        </button>
        {isCounted && (
          <IconButton label={`Nghe “${title}”`} onClick={() => speak(title)}>
            <Volume2 aria-hidden="true" className="h-4 w-4" />
          </IconButton>
        )}
      </div>
      {open && (
        <div className="space-y-2 pb-3 pl-4 pr-2">
          <p className="text-sm leading-relaxed text-slate-300" lang="vi">{useVi}</p>
          <ul className="space-y-1">
            {chooseExamples(places).map(({ before, target, after }) => (
              <li key={before + target + after} className="flex items-start gap-2">
                <p className="min-w-0 flex-1 break-words py-1 text-base leading-relaxed text-slate-200" lang="en">
                  {before}<strong className="font-semibold text-indigo-400">{target}</strong>{after}
                </p>
                <IconButton label="Nghe câu này" onClick={() => speak(before + target + after)}>
                  <Volume2 aria-hidden="true" className="h-4 w-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
