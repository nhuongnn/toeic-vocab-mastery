'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ClipboardPaste, ExternalLink, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import type { BlogPost } from '@/types/dev-english';
import type { EngineeringBlog } from '@/data/dev-english/blogs';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { MAX_ADDED_BLOGS, POSTS_PER_PAGE, addBlog, cleanUrl, findBuiltIn, listBlogs, removeBlog } from '@/lib/dev-english/blog/blogs';
import { listPasted, removeStored, type StoredArticle } from '@/lib/dev-english/blog/store';
import { SectionBar } from '../SectionBar';
import { PrimaryButton, SecondaryButton, inputClass } from '../ui';
import { Chip, IconButton, Segments, SmallButton, quietIconClass } from '../video/controls';
import { Pager } from '../Pager';
import { PasteArticle } from './PasteArticle';
import { SavedArticles } from './SavedArticles';
import { formatDate, getReadHref } from './links';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
const TITLE = `text-base font-semibold leading-snug text-slate-100 hover:underline ${FOCUS}`;

const LISTS = [
  { id: 'blogs', label: 'Bài mới' },
  { id: 'saved', label: 'Đã lưu' },
] as const;
type List = (typeof LISTS)[number]['id'];
/** Kept until the page is reloaded, so coming back from a saved article shows the saved ones again. */
let lastList: List = 'blogs';

export function BlogsHome() {
  const mounted = useMounted();
  const [list, setList] = useState<List>(lastList);
  const choose = (next: List) => {
    lastList = next;
    setList(next);
  };
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <SectionBar current="blogs" />
        <h1 className="sr-only">Blog kỹ thuật</h1>
      </header>
      <OpenAny />
      <Segments label="Danh sách" options={LISTS} value={list} onChange={choose} />
      {mounted && (list === 'saved' ? <SavedArticles /> : <Blogs />)}
    </div>
  );
}

function OpenAny() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        const url = cleanUrl(text);
        setFailed(!url);
        if (url) router.push(getReadHref(url));
      }}
    >
      <label htmlFor="article-link" className="sr-only">Mở bài viết bất kỳ</label>
      <div className="relative">
        <input
          id="article-link"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Dán link để đọc bài viết bất kỳ"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          className={`${inputClass} pr-14`}
        />
        <IconButton label="Mở bài viết" type="submit" disabled={!text.trim()} on={Boolean(text.trim())} className="absolute inset-y-0 right-2 my-auto">
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </IconButton>
      </div>
      {failed && <p role="alert" className="text-sm text-rose-400">Đây không phải link của một bài viết.</p>}
    </form>
  );
}

/** Kept until the page is reloaded, so coming back from an article shows the same blog. */
let lastBlog: string | null = null;
/** The page of each blog the learner was on, kept in the same way. */
const lastPages: Record<string, number> = {};
type PostPage = { posts: BlogPost[]; total: number };
/** First pages the learner refreshed. The shared copy of a list can be older for a while. */
let lastRefreshed: Record<string, PostPage> = {};

type PostsAnswer = Partial<PostPage> & { error?: string };

type Open = 'add' | 'remove' | 'paste' | null;

function Blogs() {
  const { progress, update } = useDevEnglishProgress();
  const { shown, added, removed } = listBlogs(progress);
  const [chosen, setChosen] = useState<string | null>(lastBlog);
  const [open, setOpen] = useState<Open>(null);
  const [undo, setUndo] = useState<EngineeringBlog | null>(null);
  const [refreshed, setRefreshed] = useState(lastRefreshed);
  const [refreshing, setRefreshing] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null);
  const blog = shown.find(({ id }) => id === chosen) ?? shown.at(0);
  const refresh = async (id: string) => {
    setRefreshing(id);
    setNotice(null);
    let text = 'Mất kết nối. Danh sách chưa được làm mới.';
    try {
      const res = await fetch(`/api/dev-english/blogs/posts?blog=${encodeURIComponent(id)}&refresh=1`, { cache: 'no-store' });
      const { posts, total = 0, error } = (await res.json().catch(() => ({}))) as PostsAnswer;
      if (res.ok && posts) {
        lastRefreshed = { ...lastRefreshed, [id]: { posts, total } };
        lastPages[id] = 1;
        setRefreshed(lastRefreshed);
        text = 'Danh sách đã được làm mới.';
      } else text = error || 'Chưa làm mới được danh sách.';
    } catch {
      // The text above already says so.
    }
    setNotice({ id, text });
    setRefreshing(null);
  };
  const toggle = (part: Open) => {
    setOpen(open === part ? null : part);
    setUndo(null);
  };
  const choose = (id: string) => {
    lastBlog = id;
    setChosen(id);
    setOpen(null);
  };
  const add = (entry: EngineeringBlog) => {
    update((current) => addBlog(current, entry));
    setUndo(null);
    choose(entry.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        <select
          aria-label="Trang blog"
          value={blog?.id ?? ''}
          disabled={!blog}
          onChange={(event) => choose(event.target.value)}
          className="h-10 min-w-0 max-w-xs flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          {!blog && <option value="">Chưa có blog nào</option>}
          {shown.map(({ id, name }) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        {blog && (
          <IconButton label="Làm mới danh sách bài" disabled={refreshing !== null} onClick={() => void refresh(blog.id)}>
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${refreshing === blog.id ? 'motion-safe:animate-spin' : ''}`} />
          </IconButton>
        )}
        <IconButton label="Thêm blog" aria-expanded={open === 'add'} on={open === 'add'} onClick={() => toggle('add')}>
          <Plus aria-hidden="true" className="h-4 w-4" />
        </IconButton>
        {blog && (
          <>
            <IconButton label={`Xoá blog ${blog.name}`} aria-expanded={open === 'remove'} on={open === 'remove'} onClick={() => toggle('remove')}>
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </IconButton>
            <span className="flex-1" />
            <IconButton label="Dán nội dung một bài" aria-expanded={open === 'paste'} on={open === 'paste'} onClick={() => toggle('paste')}>
              <ClipboardPaste aria-hidden="true" className="h-4 w-4" />
            </IconButton>
            <a href={blog.url} target="_blank" rel="noreferrer" aria-label={`Mở trang ${blog.name}`} title="Mở trang gốc, có cả bài cũ hơn" className={quietIconClass}>
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </a>
          </>
        )}
      </div>
      {notice && notice.id === blog?.id && <p role="status" className="text-sm text-slate-400">{notice.text}</p>}
      {open === 'remove' && blog && (
        <div role="group" aria-label="Xác nhận xoá blog" onKeyDown={(event) => event.key === 'Escape' && setOpen(null)} className="flex flex-wrap items-center gap-2">
          <p className="mr-1 text-sm text-slate-200">Xoá blog {blog.name} khỏi danh sách?</p>
          <SmallButton autoFocus onClick={() => setOpen(null)}>Huỷ</SmallButton>
          <SmallButton
            className="text-rose-400"
            onClick={() => {
              setUndo(blog);
              update((current) => removeBlog(current, blog.id));
              setOpen(null);
            }}
          >
            Xoá
          </SmallButton>
        </div>
      )}
      {undo && (
        <p role="status" className="text-sm text-slate-300">
          Đã xoá blog {undo.name}.{' '}
          <button type="button" onClick={() => add(undo)} className={`font-medium text-indigo-400 underline ${FOCUS}`}>Hoàn tác</button>
        </p>
      )}
      {open === 'add' && <AddBlog removed={removed} shown={shown} isFull={added.length >= MAX_ADDED_BLOGS} onAdded={add} />}
      {open === 'paste' && blog && <PasteArticle blogId={blog.id} site={blog.name} />}
      {blog ? (
        <Posts key={blog.id} blog={blog} refreshed={refreshed[blog.id]} onPaste={open === 'paste' ? undefined : () => setOpen('paste')} />
      ) : (
        <p className="text-sm text-slate-400">Bấm dấu cộng để thêm blog.</p>
      )}
    </div>
  );
}

function AddBlog({
  removed,
  shown,
  isFull,
  onAdded,
}: {
  removed: EngineeringBlog[];
  shown: EngineeringBlog[];
  isFull: boolean;
  onAdded: (blog: EngineeringBlog) => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const find = async () => {
    const known = findBuiltIn(text) ?? shown.find(({ url }) => url === cleanUrl(text));
    if (known) return onAdded(known);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/dev-english/blogs/find?q=${encodeURIComponent(text.trim())}`);
      const data = (await res.json().catch(() => ({}))) as Partial<EngineeringBlog> & { error?: string };
      if (!res.ok || !data.id || !data.url) throw new Error(data.error || 'Chưa đọc được blog này. Thử lại sau ít phút.');
      onAdded({ id: data.id, name: data.name || new URL(data.url).hostname, url: data.url });
    } catch (err) {
      setError(err instanceof TypeError || !(err instanceof Error) ? 'Mất kết nối. Thử lại nhé.' : err.message);
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      {removed.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-sm text-slate-400">Blog đã xoá:</span>
          {removed.map((blog) => (
            <Chip key={blog.id} on={false} aria-pressed={undefined} aria-label={`Thêm lại blog ${blog.name}`} onClick={() => onAdded(blog)}>
              <Plus aria-hidden="true" className="h-3.5 w-3.5" /> {blog.name}
            </Chip>
          ))}
        </div>
      )}
      {isFull ? (
        <p className="text-sm text-slate-300">Đã đủ {MAX_ADDED_BLOGS} blog. Xoá bớt một blog đã thêm để thêm blog mới.</p>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void find();
          }}
        >
          <label htmlFor="blog-link" className="block text-sm font-medium text-slate-200">Link trang blog hoặc link RSS</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="blog-link"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="https://blog.cloudflare.com"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              autoFocus
              className={inputClass}
            />
            <PrimaryButton type="submit" disabled={busy || !text.trim()} className="shrink-0">{busy ? 'Đang tìm…' : 'Thêm blog'}</PrimaryButton>
          </div>
          {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
        </form>
      )}
    </div>
  );
}

type Feed = { state: 'loading' } | ({ state: 'ready' } & PostPage) | { state: 'failed'; error: string };

function Posts({ blog, refreshed, onPaste }: { blog: EngineeringBlog; refreshed?: PostPage; onPaste?: () => void }) {
  const [loaded, setFeed] = useState<Feed>({ state: 'loading' });
  const [page, setPage] = useState(lastPages[blog.id] ?? 1);
  const [shownRefresh, setShownRefresh] = useState(refreshed);
  // A refresh shows the newest posts, whatever page was open.
  if (refreshed !== shownRefresh) {
    setShownRefresh(refreshed);
    setPage(1);
  }
  const isRefreshed = page === 1 && refreshed !== undefined;
  const feed: Feed = isRefreshed ? { state: 'ready', ...refreshed } : loaded;
  const [pasted, setPasted] = useState<StoredArticle[]>([]);
  const [attempt, setAttempt] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isGone = false;
    void listPasted(blog.id).then((found) => !isGone && setPasted(found));
    return () => {
      isGone = true;
    };
  }, [blog.id]);
  useEffect(() => {
    if (isRefreshed) return;
    const controller = new AbortController();
    fetch(`/api/dev-english/blogs/posts?blog=${encodeURIComponent(blog.id)}${page > 1 ? `&page=${page}` : ''}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as PostsAnswer;
        if (controller.signal.aborted) return;
        setFeed(res.ok && data.posts ? { state: 'ready', posts: data.posts, total: data.total ?? data.posts.length } : { state: 'failed', error: data.error || 'Chưa lấy được danh sách bài.' });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFeed({ state: 'failed', error: 'Mất kết nối. Thử lại nhé.' });
      });
    return () => controller.abort();
  }, [blog.id, page, isRefreshed, attempt]);

  const posts = feed.state === 'ready' ? feed.posts : [];
  const turnTo = (next: number) => {
    lastPages[blog.id] = next;
    setFeed({ state: 'loading' });
    setPage(next);
    topRef.current?.scrollIntoView({ block: 'start' });
  };
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-4">
      {page === 1 && pasted.length > 0 && (
        <section className="space-y-1">
          <h2 className="text-sm font-medium text-slate-400">Bài đã dán</h2>
          <ul className="divide-y divide-slate-800">
            {pasted.map(({ id, article }) => (
              <li key={id} className="flex items-center gap-2 py-2">
                <Link href={getReadHref(id, blog.id)} lang="en" className={`${TITLE} min-w-0 flex-1`}>{article.title}</Link>
                <IconButton
                  label={`Xoá bài đã dán ${article.title}`}
                  title="Xoá bài đã dán, cùng bản dịch và tóm tắt"
                  onClick={() => {
                    void removeStored(id);
                    setPasted(pasted.filter((entry) => entry.id !== id));
                  }}
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      )}
      {feed.state === 'loading' && <div className="min-h-96" role="status" aria-label="Đang tải danh sách bài" aria-busy="true" />}
      {feed.state === 'failed' && (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-slate-300">{feed.error} Bạn vẫn đọc được bài bằng cách dán nội dung.</p>
          <div className="flex flex-wrap gap-3">
            <SecondaryButton
              onClick={() => {
                setFeed({ state: 'loading' });
                setAttempt(attempt + 1);
              }}
            >
              Thử lại
            </SecondaryButton>
            {onPaste && <SecondaryButton onClick={onPaste}>Dán nội dung bài</SecondaryButton>}
          </div>
        </div>
      )}
      {posts.length > 0 && (
        <ul className="divide-y divide-slate-800">
          {posts.map(({ url, title, publishedAt, excerpt }) => (
            <li key={url} className="space-y-1 py-4 first:pt-0">
              <Link href={getReadHref(url, blog.id, publishedAt)} lang="en" className={TITLE}>{title}</Link>
              {excerpt && <p lang="en" className="line-clamp-2 text-sm leading-relaxed text-slate-400">{excerpt}</p>}
              {publishedAt && <p className="text-sm tabular-nums text-slate-500">{formatDate(publishedAt)}</p>}
            </li>
          ))}
        </ul>
      )}
      {feed.state === 'ready' && <Pager page={page} total={feed.total} perPage={POSTS_PER_PAGE} onChange={turnTo} />}
    </div>
  );
}
