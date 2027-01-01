'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Bookmark, BookmarkCheck, ExternalLink, Headphones, MessageCircleQuestion } from 'lucide-react';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { cleanUrl, listBlogs } from '@/lib/dev-english/blog/blogs';
import { parsePlainText } from '@/lib/dev-english/blog/blocks';
import { toParts } from '@/lib/dev-english/blog/speech';
import { SectionBar } from '../SectionBar';
import { SecondaryButton } from '../ui';
import { IconButton, Segments, SmallButton } from '../video/controls';
import { ArticleBlocks } from './ArticleText';
import { AskPanel } from './AskPanel';
import { PasteArticle } from './PasteArticle';
import { ReadAloudBar } from './ReadAloudBar';
import { StudyList } from './StudyList';
import { formatDate } from './links';
import { listTexts, useArticle, type ArticleControls } from './useArticle';
import { useReadAloud } from './useReadAloud';

/** Four views and two buttons share one row, also on a phone. */
function Label({ short, long }: { short: string; long: string }) {
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{long}</span>
    </>
  );
}

const VIEWS = [
  { id: 'original', label: <Label short="Gốc" long="Bản gốc" /> },
  { id: 'vi', label: <Label short="Dịch" long="Tiếng Việt" /> },
  { id: 'summary', label: 'Tóm tắt' },
  { id: 'study', label: 'Cần học' },
] as const;
type View = (typeof VIEWS)[number]['id'];
type Language = (typeof LANGUAGES)[number]['id'];
const LANGUAGES = [
  { id: 'vi', label: 'Tiếng Việt' },
  { id: 'en', label: 'English' },
] as const;

/** The first block that is not hidden above or behind the bar. Null at the start of the page. */
function findBlockInView(text: HTMLElement, bar: HTMLElement): number | null {
  if (window.scrollY < 100) return null;
  const top = bar.getBoundingClientRect().bottom;
  const block = [...text.querySelectorAll<HTMLElement>('[data-block]')].find((each) => each.getBoundingClientRect().bottom > top + 24);
  return block ? Number(block.dataset.block) : null;
}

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
  const [chosen, setView] = useState<View | null>(null);
  const [language, setLanguage] = useState<Language>('vi');
  const [isAsking, setIsAsking] = useState(false);
  const { entry, load, retry, translate, summarize, collect } = controls;
  const article = entry?.article;
  const isTranslated = entry?.isTranslated === true;
  const view = chosen ?? (isTranslated ? 'vi' : 'original');
  const translation = view === 'vi' ? entry?.translation : undefined;
  const summary = entry?.summary?.[language];
  const parts = useMemo(() => {
    if (view === 'study' || (view === 'original' && isTranslated)) return [];
    if (view === 'summary') return summary ? toParts({ title: '', blocks: parsePlainText(summary), lang: language }) : [];
    return article ? toParts({ ...article, lang: view === 'vi' ? 'vi' : 'en', translation }) : [];
  }, [view, isTranslated, article, translation, summary, language]);
  const reader = useReadAloud(parts, article?.title ?? '', controls.getVoice);
  const barRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const lastBlock = useRef<number | null>(null);
  const { block: reading } = reader;
  // Follows the voice, unless the learner has scrolled away from it.
  useEffect(() => {
    const find = (at: number | null) => textRef.current?.querySelector(`[data-block="${at}"]`);
    const [before, now] = [find(lastBlock.current)?.getBoundingClientRect(), find(reading)];
    lastBlock.current = reading;
    const top = barRef.current?.getBoundingClientRect().bottom ?? 0;
    if (!now || !before || before.bottom < top || before.top > window.innerHeight) return;
    const { bottom } = now.getBoundingClientRect();
    if (bottom > window.innerHeight - 40) window.scrollBy({ top: now.getBoundingClientRect().top - top - 24, behavior: 'smooth' });
  }, [reading]);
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
  if (!entry || !article) return <div className="min-h-[70vh]" role="status" aria-label="Đang mở bài viết" aria-busy="true" />;

  const translatedTitle = view === 'vi' ? entry.translation[article.title] : undefined;
  const choose = (next: View) => {
    setView(next);
    // Choosing the view is asking for it. After a failure there is a button instead.
    if (next === 'vi' && !controls.translating.error) void translate();
    if (next === 'summary' && !entry.summary && !controls.summarizing.error) void summarize();
    if (next === 'study' && !entry.study && !controls.collecting.error) void collect();
  };
  const listen = () => {
    if (reader.status !== 'idle') return reader.stop();
    reader.start(textRef.current && barRef.current ? findBlockInView(textRef.current, barRef.current) : null);
  };
  const isTranslating = view === 'vi' && controls.translating.busy;
  const details = [blogName || article.site, article.author, formatDate(date || article.publishedAt)].filter(Boolean).join(' · ');

  return (
    <div className={isAsking ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-8' : ''}>
      <article className="mx-auto w-full min-w-0 max-w-3xl space-y-5">
        <header className="space-y-2">
          <h1 className="text-2xl font-bold leading-tight text-slate-100 sm:text-3xl" lang={translatedTitle ? undefined : 'en'}>{translatedTitle ?? article.title}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
            {details}
            {article.url && (
              <a href={article.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-indigo-400 hover:underline focus-visible:outline-2 focus-visible:outline-indigo-500">
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" /> Trang gốc
              </a>
            )}
            {!isTranslated && <button
              type="button"
              aria-pressed={controls.isSaved}
              disabled={controls.saving.busy}
              title={controls.isSaved ? 'Bỏ lưu bài này' : 'Lưu bài, cùng bản dịch, tóm tắt và hỏi đáp'}
              onClick={() => void controls.toggleSaved()}
              className="inline-flex items-center gap-1.5 text-indigo-400 hover:underline focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-40 pointer-coarse:min-h-10"
            >
              {controls.isSaved ? <BookmarkCheck aria-hidden="true" className="h-3.5 w-3.5" /> : <Bookmark aria-hidden="true" className="h-3.5 w-3.5" />}
              {controls.isSaved ? 'Đã lưu' : 'Lưu bài'}
            </button>}
          </p>
          {controls.saving.error && <p role="alert" className="text-sm text-rose-400">{controls.saving.error}</p>}
        </header>
        <div ref={barRef} className="sticky top-16 z-20 -mx-4 space-y-2 bg-slate-950 px-4 py-2">
          <div className="flex items-center gap-2">
            <Segments label="Cách xem" options={VIEWS} value={view} onChange={choose} />
            <span className="flex-1" />
            <IconButton
              label={reader.status === 'idle' ? 'Nghe bài viết' : 'Tắt đọc'}
              hint={isTranslating ? 'đợi dịch xong' : 'đọc từ đoạn đang xem'}
              on={reader.status !== 'idle'}
              disabled={parts.length === 0 || isTranslating}
              onClick={listen}
              className="px-2.5"
            >
              <Headphones aria-hidden="true" className="h-4 w-4" /> <span className="hidden sm:inline">Nghe</span>
            </IconButton>
            <IconButton label="Hỏi AI về bài viết" disabled={article.blocks.length === 0} aria-expanded={isAsking} on={isAsking} onClick={() => setIsAsking(!isAsking)} className="px-2.5">
              <MessageCircleQuestion aria-hidden="true" className="h-4 w-4" /> <span className="hidden sm:inline">Hỏi AI</span>
            </IconButton>
          </div>
          <ReadAloudBar reader={reader} lang={view === 'summary' ? language : view === 'vi' ? 'vi' : 'en'} />
        </div>
        <div ref={textRef} className="space-y-4 text-base leading-7 text-slate-200" lang={view === 'original' ? 'en' : undefined}>
          {view === 'original' && !isTranslated && <ArticleBlocks blocks={article.blocks} reading={reading} />}
          {view === 'original' && isTranslated && (
            <div lang="vi" className="space-y-4">
              <p className="text-sm text-slate-300">Chưa tải được bản gốc từ trang blog. App chỉ lưu bản dịch, tóm tắt và phần cần học.</p>
              <SecondaryButton onClick={retry}>Tải lại bản gốc</SecondaryButton>
              <PasteArticle blogId={blogId} site={blogName ?? ''} url={id} onSaved={retry} />
            </div>
          )}
          {view === 'vi' && <Translation controls={controls} reading={reading} />}
          {view === 'summary' && <SummaryView controls={controls} reading={reading} language={language} setLanguage={setLanguage} />}
          {view === 'study' && <StudyView controls={controls} />}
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

/** The AI needs the original, and the blog does not give it now. */
const NotKept = () => <p className="text-sm text-slate-300">Phần này chưa có sẵn và chưa tạo được, vì chưa tải được bản gốc. Mở mục Bản gốc để tải lại hoặc dán bài.</p>;

function Translation({ controls: { entry, translating, translate }, reading }: { controls: ArticleControls; reading: number | null }) {
  if (!entry) return null;
  if (entry.isTranslated && entry.article.blocks.length === 0) return <NotKept />;
  const texts = listTexts(entry.article);
  const done = texts.filter((text) => entry.translation[text]).length;
  return (
    <>
      {translating.busy && (
        <p role="status" className="text-sm tabular-nums text-slate-400">AI đang dịch, xong {done}/{texts.length} đoạn. Đoạn mờ là đoạn chưa dịch.</p>
      )}
      {translating.error && <Failed error={translating.error} label="Dịch tiếp" onRetry={() => void translate()} />}
      <ArticleBlocks blocks={entry.article.blocks} translation={entry.translation} reading={reading} />
    </>
  );
}

function SummaryView({
  controls: { entry, summarizing, summarize },
  reading,
  language,
  setLanguage,
}: {
  controls: ArticleControls;
  reading: number | null;
  language: Language;
  setLanguage: (language: Language) => void;
}) {
  if (summarizing.busy) return <p role="status" className="text-sm text-slate-400">AI đang tóm tắt, thường mất dưới nửa phút…</p>;
  if (summarizing.error) return <Failed error={summarizing.error} label="Thử lại" onRetry={() => void summarize()} />;
  if (!entry?.summary) return entry?.isTranslated ? <NotKept /> : null;
  return (
    <>
      <Segments label="Ngôn ngữ tóm tắt" options={LANGUAGES} value={language} onChange={setLanguage} />
      <div lang={language} className="space-y-4"><ArticleBlocks blocks={parsePlainText(entry.summary[language])} reading={reading} /></div>
    </>
  );
}

function StudyView({ controls: { entry, collecting, collect } }: { controls: ArticleControls }) {
  if (collecting.busy) return <p role="status" className="text-sm text-slate-400">AI đang chọn từ và mẫu câu, thường mất dưới nửa phút…</p>;
  if (collecting.error) return <Failed error={collecting.error} label="Thử lại" onRetry={() => void collect()} />;
  if (!entry?.study) return entry?.isTranslated ? <NotKept /> : null;
  return <StudyList items={entry.study} blocks={entry.isTranslated ? null : entry.article.blocks} />;
}
