'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { LatestPage, LatestPost } from '@/types/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { POSTS_PER_PAGE, listBlogs } from '@/lib/dev-english/blog/blogs';
import { Pager } from '../Pager';
import { SecondaryButton } from '../ui';
import { FOCUS, PostRow } from './PostRow';
import { formatDate, getReadHref } from './links';

type Names = Map<string, string>;
type Feed = { state: 'loading' } | ({ state: 'ready'; isChecking?: boolean } & LatestPage) | { state: 'failed'; error: string };

const getKey = ({ blogId, url }: LatestPost) => `${blogId} ${url}`;

/** Kept until the page is reloaded, so coming back from an article shows the same page. */
let lastPage = { query: '', page: 1 };

/** The newest posts of all blogs the learner has, in one list. */
export function LatestPosts() {
  const { progress } = useDevEnglishProgress();
  const { shown } = listBlogs(progress);
  if (shown.length === 0) return <p className="text-sm text-slate-400">Chưa có blog nào. Thêm blog ở mục Theo blog.</p>;
  // Sorted, so learners with the same blogs share one answer of the CDN.
  const query = shown.map(({ id }) => `blog=${encodeURIComponent(id)}`).sort().join('&');
  return <Latest key={query} query={query} names={new Map(shown.map(({ id, name }) => [id, name]))} />;
}

function Latest({ query, names }: { query: string; names: Names }) {
  const [feed, setFeed] = useState<Feed>({ state: 'loading' });
  const [page, setPage] = useState(lastPage.query === query ? lastPage.page : 1);
  const [attempt, setAttempt] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    let isAnswered = false;
    // Asking all blogs takes seconds. Until then the learner sees the posts that are already known.
    if (page === 1) {
      fetch(`/api/dev-english/blogs/latest?${query}&stored=1`, { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) return;
          const known = (await res.json()) as LatestPage;
          if (!isAnswered && !controller.signal.aborted) setFeed({ state: 'ready', isChecking: true, ...known });
        })
        .catch(() => {
          // The other request says what is wrong.
        });
    }
    fetch(`/api/dev-english/blogs/latest?${query}&page=${page}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as Partial<LatestPage> & { error?: string };
        if (controller.signal.aborted) return;
        isAnswered = true;
        const { posts, total = 0, missing, newest, error } = data;
        setFeed(res.ok && posts ? { state: 'ready', posts, total, missing, newest } : { state: 'failed', error: error || 'Chưa lấy được danh sách bài.' });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        isAnswered = true;
        setFeed({ state: 'failed', error: 'Mất kết nối. Thử lại nhé.' });
      });
    return () => controller.abort();
  }, [query, page, attempt]);

  const turnTo = (next: number) => {
    lastPage = { query, page: next };
    setFeed({ state: 'loading' });
    setPage(next);
    topRef.current?.scrollIntoView({ block: 'start' });
  };
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-5">
      {feed.state === 'loading' && <div className="min-h-96" role="status" aria-label="Đang tải danh sách bài" aria-busy="true" />}
      {feed.state === 'failed' && (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-slate-300">{feed.error}</p>
          <SecondaryButton
            onClick={() => {
              setFeed({ state: 'loading' });
              setAttempt(attempt + 1);
            }}
          >
            Thử lại
          </SecondaryButton>
        </div>
      )}
      {feed.state === 'ready' && (
        <>
          <Posts {...feed} names={names} />
          <Pager page={page} total={feed.total} perPage={POSTS_PER_PAGE} onChange={turnTo} />
        </>
      )}
    </div>
  );
}

function Posts({ posts, missing = [], newest = [], isChecking = false, names }: LatestPage & { isChecking?: boolean; names: Names }) {
  // Posts that are also in the list below go last, so the blogs missing there are seen without scrolling.
  const onPage = new Set(posts.map(getKey));
  const ordered = [...newest.filter((post) => !onPage.has(getKey(post))), ...newest.filter((post) => onPage.has(getKey(post)))];
  return (
    <>
      {missing.length > 0 && (
        <p role="status" className="text-sm text-slate-300">
          Chưa kiểm tra được bài mới của {missing.map((id) => names.get(id) ?? id).join(', ')}.
        </p>
      )}
      {ordered.length > 1 && (
        <>
          <section aria-labelledby="newest-of-each" className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="newest-of-each" className="text-sm font-medium text-slate-400">Bài mới nhất của từng blog</h2>
              {/* On the same line, so the page does not move when it goes away. */}
              <p role="status" className="text-xs text-slate-400">{isChecking && 'Đang tìm bài mới…'}</p>
            </div>
            <ul className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-color:var(--color-slate-700)_transparent] [scrollbar-width:thin]">
              {ordered.map((post) => (
                <li key={getKey(post)} className="flex w-52 shrink-0 snap-start flex-col gap-1 rounded-xl border border-slate-800 bg-slate-900 p-3">
                  <p className="truncate text-xs font-medium text-slate-300">{names.get(post.blogId)}</p>
                  <Link
                    href={getReadHref(post.url, post.blogId, post.publishedAt)}
                    lang="en"
                    className={`line-clamp-3 text-sm font-medium leading-snug text-slate-100 hover:underline ${FOCUS}`}
                  >
                    {post.title}
                  </Link>
                  <p className="mt-auto text-xs tabular-nums text-slate-400">{formatDate(post.publishedAt)}</p>
                </li>
              ))}
            </ul>
          </section>
          <h2 className="text-sm font-medium text-slate-400">Tất cả, theo ngày đăng</h2>
        </>
      )}
      <ul className="divide-y divide-slate-800">
        {posts.map((post) => (
          <PostRow key={getKey(post)} post={post} blogId={post.blogId} blogName={names.get(post.blogId)} />
        ))}
      </ul>
    </>
  );
}
