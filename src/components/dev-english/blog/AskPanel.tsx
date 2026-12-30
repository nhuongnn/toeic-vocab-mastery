import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Eraser, X } from 'lucide-react';
import { MAX_QUESTION } from '@/lib/dev-english/blog/ai';
import { IconButton } from '../video/controls';
import { inputClass } from '../ui';
import { Markdown } from './ArticleText';
import type { ArticleControls } from './useArticle';

const STARTERS = [
  'Vì sao họ chọn thiết kế này thay vì các phương án khác?',
  'Trade-off và giới hạn lớn nhất của giải pháp là gì?',
  'Khi nào nên và không nên áp dụng cách này?',
];

/** Questions about the open article. Beside the article on wide screens, over it on small ones. */
export function AskPanel({ controls, onClose }: { controls: ArticleControls; onClose: () => void }) {
  const { entry, asking, ask, clearChat } = controls;
  const [text, setText] = useState('');
  const panelRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chat = entry?.chat ?? [];
  const isWaiting = asking.busy && chat.at(-1)?.role === 'user';

  useEffect(() => {
    // At the start of the page the panel reaches below the screen, with the field in the hidden part.
    const panel = panelRef.current;
    if (panel && panel.getBoundingClientRect().bottom > window.innerHeight) panel.scrollIntoView({ block: 'start' });
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  // A new question is scrolled to. The answer then grows below it, and is read from its start.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [isWaiting]);

  const submit = async (question: string) => {
    if (!question.trim() || asking.busy) return;
    setText('');
    if (!(await ask(question.trim()))) setText((typed) => typed || question);
  };

  return (
    <aside
      ref={panelRef}
      aria-label="Hỏi AI về bài viết"
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="fixed inset-x-0 bottom-0 top-16 z-[60] flex scroll-mt-20 flex-col border-t border-slate-800 bg-slate-900 lg:sticky lg:top-20 lg:z-10 lg:h-[calc(100dvh-11.5rem)] lg:rounded-2xl lg:border"
    >
      <header className="flex items-center gap-1 border-b border-slate-800 py-1.5 pl-4 pr-2">
        <h2 className="flex-1 text-sm font-semibold text-slate-100">Hỏi về bài này</h2>
        {chat.length > 0 && (
          <IconButton label="Xoá cuộc hỏi đáp" disabled={asking.busy} onClick={clearChat}><Eraser aria-hidden="true" className="h-4 w-4" /></IconButton>
        )}
        <IconButton label="Đóng" onClick={onClose}><X aria-hidden="true" className="h-4 w-4" /></IconButton>
      </header>
      <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 text-[15px] leading-relaxed text-slate-200">
        {chat.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-slate-400">AI trả lời dựa trên nội dung bài. Hỏi bằng tiếng Việt hoặc tiếng Anh.</p>
            {STARTERS.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => void submit(question)}
                className="block w-full rounded-xl border border-slate-700 px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:outline-indigo-500"
              >
                {question}
              </button>
            ))}
          </div>
        )}
        {chat.map(({ role, content }, at) =>
          role === 'user' ? (
            <p key={at} className="ml-8 whitespace-pre-wrap break-words rounded-2xl bg-indigo-500/15 px-3.5 py-2 text-slate-100">{content}</p>
          ) : (
            <div key={at} className="space-y-3"><Markdown text={content} /></div>
          )
        )}
        {isWaiting && <p role="status" className="text-sm text-slate-400">AI đang đọc bài…</p>}
        {asking.error && <p role="alert" className="text-sm text-rose-400">{asking.error}</p>}
      </div>
      <form
        className="relative border-t border-slate-800 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(text);
        }}
      >
        <label htmlFor="article-question" className="sr-only">Câu hỏi</label>
        <textarea
          ref={inputRef}
          id="article-question"
          rows={2}
          value={text}
          maxLength={MAX_QUESTION}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter also ends a Vietnamese word that is still being composed.
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            void submit(text);
          }}
          placeholder="Hỏi về bài viết"
          className={`${inputClass} resize-none pr-14`}
        />
        <IconButton label="Gửi" type="submit" on={Boolean(text.trim())} disabled={!text.trim() || asking.busy} className="absolute bottom-6 right-5">
          <ArrowUp aria-hidden="true" className="h-4 w-4" />
        </IconButton>
      </form>
    </aside>
  );
}

