'use client';

import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ExternalLink, MessageCircleQuestion } from 'lucide-react';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { cleanUrl, listBlogs } from '@/lib/dev-english/blog/blogs';
import { SectionBar } from '../SectionBar';
import { SecondaryButton } from '../ui';
import { IconButton, Segments, SmallButton, quietIconClass } from '../video/controls';
import { ArticleBlocks, Markdown } from './ArticleText';
import { AskPanel } from './AskPanel';
import { PasteArticle } from './PasteArticle';
import { formatDate } from './links';
import { listTexts, useArticle, type ArticleControls } from './useArticle';

const VIEWS = [
  { id: 'original', label: 'Bản gốc' },
  { id: 'vi', label: 'Tiếng Việt' },
  { id: 'summary', label: 'Tóm tắt' },
] as const;
type View = (typeof VIEWS)[number]['id'];
const LANGUAGES = [
  { id: 'vi', label: 'Tiếng Việt' },
  { id: 'en', label: 'English' },
] as const;

export function ArticleReader() {
  const params = useSearchParams();
  const mounted = useMounted();
  const asked = params.get('u') ?? '';
  const id = asked.startsWith('pasted:') ? asked : cleanUrl(asked);
  const blogId = params.get('b') ?? '';
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar back={{ href: '/dev-english/blogs', label: 'Blog kỹ thuật' }} />
      {!id && <p role="alert" className="text-sm text-slate-300">Link bài viết không đúng.</p>}
      {mounted && id && <Reader key={id} id={id} blogId={blogId} date={params.get('d') ?? ''} />}
    </div>
  );
}

function Reader({ id, blogId, date }: { id: string; blogId: string; date: string }) {
  const controls = useArticle(id, blogId);
  const { progress } = useDevEnglishProgress();
  const [view, setView] = useState<View>('original');
  const [isAsking, setIsAsking] = useState(false);
  const { entry, load, retry, translate, summarize } = controls;
  const blogName = listBlogs(progress).shown.find((blog) => blog.id === blogId)?.name;

  if (load.state === 'failed') {
    return (
      <div className="max-w-3xl space-y-4">
        <p role="alert" className="text-base text-slate-200">{load.error}</p>
        <div className="flex flex-wrap items-center gap-3">
          <SecondaryButton onClick={retry}>Thử lại</SecondaryButton>
          {id.startsWith('https://') && (
            <a href={id} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-400 underline">Mở trang gốc</a>
          )}
        </div>
        {id.startsWith('https://') && <PasteArticle blogId={blogId} site={blogName ?? ''} url={id} onSaved={retry} />}
      </div>
    );
  }
  if (!entry) return <div className="min-h-[70vh]" role="status" aria-label="Đang mở bài viết" aria-busy="true" />;

  const { article } = entry;
  const translatedTitle = view === 'vi' ? entry.translation[article.title] : undefined;
  const choose = (next: View) => {
    setView(next);
    // Choosing the view is asking for it. After a failure there is a button instead.
    if (next === 'vi' && !controls.translating.error) void translate();
    if (next === 'summary' && !entry.summary && !controls.summarizing.error) void summarize();
  };
  const details = [blogName || article.site, article.author, formatDate(date || article.publishedAt)].filter(Boolean).join(' · ');

  return (
    <div className={isAsking ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-8' : ''}>
      <article className="mx-auto w-full min-w-0 max-w-3xl space-y-5">
        <header className="space-y-2">
          <h1 className="text-2xl font-bold leading-tight text-slate-100 sm:text-3xl" lang={translatedTitle ? undefined : 'en'}>{translatedTitle ?? article.title}</h1>
          <p className="text-sm text-slate-400">{details}</p>
        </header>
        <div className="sticky top-16 z-20 -mx-4 flex items-center gap-2 bg-slate-950 px-4 py-2">
          <Segments label="Cách xem" options={VIEWS} value={view} onChange={choose} />
          <span className="flex-1" />
          {article.url && (
            <a href={article.url} target="_blank" rel="noreferrer" aria-label="Mở trang gốc" title="Mở trang gốc" className={quietIconClass}>
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </a>
          )}
          <IconButton label="Hỏi AI về bài viết" aria-expanded={isAsking} on={isAsking} onClick={() => setIsAsking(!isAsking)} className="px-2.5">
            <MessageCircleQuestion aria-hidden="true" className="h-4 w-4" /> Hỏi AI
          </IconButton>
        </div>
        <div className="space-y-4 text-base leading-7 text-slate-200" lang={view === 'original' ? 'en' : undefined}>
          {view === 'original' && <ArticleBlocks blocks={article.blocks} />}
          {view === 'vi' && <Translation controls={controls} />}
          {view === 'summary' && <SummaryView controls={controls} />}
        </div>
      </article>
      {isAsking && <AskPanel controls={controls} onClose={() => setIsAsking(false)} />}
    </div>
  );
}

function Failed({ error, label, onRetry }: { error: string; label: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="alert" className="text-sm text-rose-400">{error}</p>
      <SmallButton onClick={onRetry}>{label}</SmallButton>
    </div>
  );
}

function Translation({ controls: { entry, translating, translate } }: { controls: ArticleControls }) {
  if (!entry) return null;
  const texts = listTexts(entry.article);
  const done = texts.filter((text) => entry.translation[text]).length;
  return (
    <>
      {translating.busy && (
        <p role="status" className="text-sm tabular-nums text-slate-400">AI đang dịch, xong {done}/{texts.length} đoạn. Đoạn mờ là đoạn chưa dịch.</p>
      )}
      {translating.error && <Failed error={translating.error} label="Dịch tiếp" onRetry={() => void translate()} />}
      <ArticleBlocks blocks={entry.article.blocks} translation={entry.translation} />
    </>
  );
}

function SummaryView({ controls: { entry, summarizing, summarize } }: { controls: ArticleControls }) {
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]['id']>('vi');
  if (summarizing.busy) return <p role="status" className="text-sm text-slate-400">AI đang tóm tắt, thường mất dưới nửa phút…</p>;
  if (summarizing.error) return <Failed error={summarizing.error} label="Thử lại" onRetry={() => void summarize()} />;
  if (!entry?.summary) return null;
  return (
    <>
      <Segments label="Ngôn ngữ tóm tắt" options={LANGUAGES} value={language} onChange={setLanguage} />
      <div lang={language} className="space-y-4"><Markdown text={entry.summary[language]} /></div>
    </>
  );
}
