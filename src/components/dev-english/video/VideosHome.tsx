'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus, Trash2, X } from 'lucide-react';
import type { AddedChannel, FeedVideo, VideoRecord } from '@/types/dev-english';
import { videoChannels } from '@/data/dev-english/video-channels';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { MAX_ADDED_CHANNELS, VIDEOS_PER_PAGE, addChannel, listChannels, removeChannel } from '@/lib/dev-english/video/channels';
import { removeStoredSummary } from '@/lib/dev-english/video/summary-store';
import { removeTranscript } from '@/lib/dev-english/video/transcript-store';
import { formatTime, parseVideoId } from '@/lib/dev-english/video/youtube';
import { Pager } from '../Pager';
import { SectionBar } from '../SectionBar';
import { PrimaryButton, SecondaryButton, inputClass } from '../ui';
import { CaptionMark, useCaptionSources } from './CaptionMark';
import { LearningButton } from './LearningButton';
import { SavedVideoControls } from './SavedVideoControls';
import { Chip, IconButton, SmallButton } from './controls';
import { useVideoLibrary } from './useVideoLibrary';

/** Videos on one page of the lists without pictures. */
const ROWS_PER_PAGE = 10;
/** Captions are looked up for this many of the latest videos. */
const MAX_MARKED = 200;
const LINK = 'text-base font-semibold text-slate-100 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

/** The page each list was on, kept until the page is reloaded, so coming back from a video shows the same one. */
const lastPages: Record<string, number> = {};

/** `list` names the list in lastPages. `topRef` goes on the element to scroll to when the page is turned. */
function usePage(list: string) {
  const [page, setPage] = useState(lastPages[list] ?? 1);
  const topRef = useRef<HTMLDivElement>(null);
  const turnTo = (next: number) => {
    lastPages[list] = next;
    setPage(next);
    topRef.current?.scrollIntoView({ block: 'start' });
  };
  return { page, turnTo, topRef };
}

/** The same for a list that is here as a whole. */
function useRows<T>(list: string, all: T[]) {
  const { page: asked, turnTo, topRef } = usePage(list);
  // Removing a video can empty the last page.
  const page = Math.min(asked, Math.max(1, Math.ceil(all.length / ROWS_PER_PAGE)));
  return {
    rows: all.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE),
    topRef,
    pager: <Pager page={page} total={all.length} perPage={ROWS_PER_PAGE} onChange={turnTo} />,
  };
}

export function VideosHome() {
  const mounted = useMounted();
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <SectionBar current="videos" />
        <h1 className="sr-only">Video cho dev</h1>
      </header>
      <OpenAny />
      {mounted && <VideoTabs />}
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
        const id = parseVideoId(text);
        setFailed(!id);
        if (id) router.push(`/dev-english/videos/watch?v=${id}`);
      }}
    >
      <label htmlFor="video-link" className="sr-only">Mở video bất kỳ</label>
      <div className="relative max-w-xl">
        <input
          id="video-link"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Dán link YouTube để mở video bất kỳ"
          autoComplete="off"
          className={`${inputClass} pr-14`}
        />
        <IconButton label="Mở video" type="submit" disabled={!text.trim()} on={Boolean(text.trim())} className="absolute inset-y-0 right-2 my-auto">
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </IconButton>
      </div>
      {failed && <p role="alert" className="text-sm text-rose-400">Đây không phải link của một video YouTube.</p>}
    </form>
  );
}

function Saved({ controls }: { controls: ReturnType<typeof useVideoLibrary> }) {
  const { library, error } = controls;
  const all = library ? [
    ...library.downloads.map(({ id, title }) => ({ id, title, detail: '' })),
    ...library.saved.map(({ id, title, author, duration }) => ({ id, title, detail: `${author}, ${formatTime(duration)}` })),
  ] : [];
  const { rows, topRef, pager } = useRows('saved', all);
  if (!library) return null;
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-3">
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      {rows.length === 0 ? (
        <p className="text-sm leading-relaxed text-slate-400">Chưa có video nào. Mở một video rồi bấm &quot;Tải về máy&quot; để xem khi không có mạng.</p>
      ) : (
        <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          {rows.map(({ id, title, detail }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
              <div className="min-w-0">
                <Link href={`/dev-english/videos/watch?v=${id}`} className={LINK} lang="en">{title || id}</Link>
                {detail && <p className="text-sm text-slate-400">{detail}</p>}
              </div>
              <SavedVideoControls id={id} controls={controls} />
            </li>
          ))}
        </ul>
      )}
      {pager}
    </div>
  );
}

const TABS = [
  { id: 'latest', label: 'Mới nhất' },
  { id: 'channels', label: 'Theo kênh' },
  { id: 'learning', label: 'Đang học' },
  { id: 'recent', label: 'Gần đây' },
  { id: 'saved', label: 'Đã tải' },
] as const;
type TabId = (typeof TABS)[number]['id'];

/** Kept until the page is reloaded, so coming back from a video shows the same list. */
let lastTab: TabId | null = null;

function VideoTabs() {
  const { progress } = useDevEnglishProgress();
  const videos = Object.entries(progress.videos).sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt));
  const sources = useCaptionSources(videos.slice(0, MAX_MARKED).map(([id]) => id));
  const learning = videos.filter(([, { learning: marked }]) => marked);
  const recent = videos.filter(([, { learning: marked }]) => !marked);
  const [chosen, setChosen] = useState<TabId>(() => lastTab ?? TABS[0].id);
  const controls = useVideoLibrary();
  // Videos can only be saved on the learner's machine. An open tab stays while that is being asked again.
  const hasSaved = controls.library ? controls.library.enabled : chosen === 'saved';
  const tabs = TABS.filter(({ id }) => id !== 'saved' || hasSaved);
  const active = tabs.some(({ id }) => id === chosen) ? chosen : TABS[0].id;
  const buttons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    lastTab = active;
  }, [active]);
  const onKeyDown = (event: React.KeyboardEvent) => {
    const at = tabs.findIndex(({ id }) => id === active);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const { id } = tabs[(next + tabs.length) % tabs.length];
    setChosen(id);
    buttons.current[id]?.focus();
  };
  // Hidden panels stay in the page, so the chosen channel and its videos are still there on return.
  const panel = (id: TabId) => ({ role: 'tabpanel', id: `videos-panel-${id}`, 'aria-labelledby': `videos-tab-${id}`, hidden: id !== active });

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Danh sách video" onKeyDown={onKeyDown} className="flex overflow-x-auto border-b border-slate-800 sm:gap-2">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            ref={(button) => {
              buttons.current[id] = button;
            }}
            type="button"
            role="tab"
            id={`videos-tab-${id}`}
            aria-selected={id === active}
            aria-controls={`videos-panel-${id}`}
            tabIndex={id === active ? 0 : -1}
            onClick={() => setChosen(id)}
            className={`h-11 shrink-0 grow whitespace-nowrap border-b-2 px-1 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 sm:grow-0 sm:px-3 sm:text-sm ${
              id === active ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div {...panel('latest')}>
        <Latest />
      </div>
      <div {...panel('channels')}>
        <Channels />
      </div>
      <div {...panel('learning')}>
        {learning.length > 0 ? (
          <VideoList list="learning" videos={learning} sources={sources} />
        ) : (
          <p className="text-sm leading-relaxed text-slate-400">Bấm dấu trang ở một video để giữ video đó ở đây.</p>
        )}
      </div>
      <div {...panel('recent')} className="space-y-3">
        {recent.length > 0 ? (
          <VideoList list="recent" videos={recent} sources={sources} />
        ) : (
          <p className="text-sm leading-relaxed text-slate-400">Video bạn đã mở mà không đánh dấu đang học sẽ nằm ở đây.</p>
        )}
      </div>
      {hasSaved && (
        <div {...panel('saved')}>
          <Saved controls={controls} />
        </div>
      )}
    </div>
  );
}

function VideoList({
  list,
  videos,
  sources,
}: {
  list: string;
  videos: [string, VideoRecord][];
  sources: ReturnType<typeof useCaptionSources>;
}) {
  const { update } = useDevEnglishProgress();
  const { rows, topRef, pager } = useRows(list, videos);
  const forget = (id: string) => {
    update((current) => {
      const rest = { ...current.videos };
      delete rest[id];
      return { ...current, videos: rest, updatedAt: new Date().toISOString() };
    });
    void removeTranscript(id);
    removeStoredSummary(id);
  };
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-3">
      <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        {rows.map(([id, { title, author, time, duration, parts }]) => {
          const done = Object.values(parts).filter((part) => part.after).length;
          return (
            <li key={id} className="flex items-center justify-between gap-1 px-4 py-2.5">
              <div className="min-w-0 flex-1 space-y-0.5">
                <Link href={`/dev-english/videos/watch?v=${id}`} className={LINK} lang="en">{title || id}</Link>
                <p className="text-sm text-slate-400">
                  {author && `${author}, `}
                  {formatTime(time)}
                  {duration > 0 && ` / ${formatTime(duration)}`}
                  {done > 0 && `, đã luyện ${done} đoạn`}
                </p>
                <CaptionMark id={id} sources={sources} />
              </div>
              <LearningButton id={id} title={title} author={author} />
              <IconButton
                label={`Bỏ ${title || id} khỏi danh sách`}
                title="Bỏ khỏi danh sách. Các cụm đã lưu vẫn còn"
                onClick={() => forget(id)}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </IconButton>
            </li>
          );
        })}
      </ul>
      {pager}
    </div>
  );
}

/** The newest videos of all channels the learner has, in one list. */
function Latest() {
  const { progress } = useDevEnglishProgress();
  const { shown } = listChannels(progress);
  if (shown.length === 0) return <p className="text-sm leading-relaxed text-slate-400">Chưa có kênh nào. Thêm kênh ở mục Theo kênh.</p>;
  // Sorted, so learners with the same channels share one answer of the CDN.
  const ids = shown.map(({ id }) => id).sort();
  return <Feed key={ids.join()} channels={shown} channelIds={ids.join()} />;
}

/** Kept in the same way as the tab. */
let lastChannel = videoChannels[0].id;

function Channels() {
  const { progress, update } = useDevEnglishProgress();
  const [chosen, setChosen] = useState(lastChannel);
  const [isAdding, setIsAdding] = useState(false);
  /** The channel the learner is asked about before it is deleted. */
  const [asking, setAsking] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ id: string; channel: AddedChannel } | null>(null);
  const { shown, added, deleted } = listChannels(progress);
  const channel = shown.find(({ id }) => id === chosen) ?? shown.at(0);
  const choose = (id: string) => {
    lastChannel = id;
    setChosen(id);
  };
  const add = (id: string, entry: AddedChannel) => {
    update((current) => addChannel(current, id, entry));
    choose(id);
    setIsAdding(false);
    setAsking(null);
    setRemoved(null);
  };
  const remove = ({ id, name }: { id: string; name: string }) => {
    setRemoved({ id, channel: progress.channels[id] ?? { name, addedAt: new Date().toISOString() } });
    update((current) => removeChannel(current, id));
    setAsking(null);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1">
        <select
          aria-label="Kênh"
          value={channel?.id ?? ''}
          disabled={!channel}
          onChange={(event) => {
            choose(event.target.value);
            setAsking(null);
          }}
          className="h-10 min-w-0 max-w-xs flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        >
          {!channel && <option value="">Chưa có kênh nào</option>}
          {shown.map(({ id, name }) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        <IconButton label="Thêm kênh" aria-expanded={isAdding} on={isAdding} onClick={() => setIsAdding(!isAdding)}>
          <Plus aria-hidden="true" className="h-4 w-4" />
        </IconButton>
        {channel && (
          <IconButton
            label={`Xoá kênh ${channel.name}`}
            aria-expanded={asking === channel.id}
            on={asking === channel.id}
            onClick={() => {
              setAsking(asking === channel.id ? null : channel.id);
              setRemoved(null);
            }}
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
          </IconButton>
        )}
      </div>
      {channel && asking === channel.id && (
        <div
          role="group"
          aria-label="Xác nhận xoá kênh"
          onKeyDown={(event) => event.key === 'Escape' && setAsking(null)}
          className="flex flex-wrap items-center gap-2"
        >
          <p className="mr-1 text-sm text-slate-200">Xoá kênh {channel.name} khỏi danh sách?</p>
          <SmallButton autoFocus onClick={() => setAsking(null)}>Huỷ</SmallButton>
          <SmallButton className="text-rose-400" onClick={() => remove(channel)}>Xoá</SmallButton>
        </div>
      )}
      {removed && (
        <p role="status" className="text-sm text-slate-300">
          Đã xoá kênh {removed.channel.name}.{' '}
          <button
            type="button"
            onClick={() => add(removed.id, removed.channel)}
            className="font-medium text-indigo-400 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            Hoàn tác
          </button>
        </p>
      )}
      {isAdding && deleted.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-sm text-slate-400">Kênh đã xoá:</span>
          {deleted.map(({ id, name }) => (
            <Chip
              key={id}
              on={false}
              aria-pressed={undefined}
              aria-label={`Thêm lại kênh ${name}`}
              onClick={() => add(id, { name, addedAt: new Date().toISOString() })}
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" /> {name}
            </Chip>
          ))}
        </div>
      )}
      {isAdding && (
        <AddChannel
          isFull={added.length >= MAX_ADDED_CHANNELS}
          onAdded={(id, name) => add(id, { name, addedAt: new Date().toISOString() })}
        />
      )}
      {channel ? (
        <>
          <p className="text-sm leading-relaxed text-slate-400">
            {channel.noteVi && `${channel.noteVi}. `}
            <a href={`https://www.youtube.com/channel/${channel.id}/videos`} target="_blank" rel="noreferrer" className="font-medium text-indigo-400 underline">
              Tìm video cũ hơn trên YouTube
            </a>
          </p>
          <Feed key={channel.id} channels={[channel]} channelIds={channel.id} />
        </>
      ) : (
        <p className="text-sm leading-relaxed text-slate-400">Bấm dấu cộng để thêm kênh.</p>
      )}
    </div>
  );
}

function AddChannel({ isFull, onAdded }: { isFull: boolean; onAdded: (id: string, name: string) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const find = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/dev-english/videos/channels?q=${encodeURIComponent(text.trim())}`);
      const data = (await res.json().catch(() => ({}))) as { id?: string; name?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error || 'Chưa tìm được kênh. Thử lại sau ít phút.');
      onAdded(data.id, data.name || data.id);
    } catch (err) {
      setError(err instanceof TypeError || !(err instanceof Error) ? 'Mất kết nối. Thử lại nhé.' : err.message);
      setBusy(false);
    }
  };
  if (isFull) return <p className="text-sm text-slate-300">Đã đủ {MAX_ADDED_CHANNELS} kênh. Xoá bớt một kênh đã thêm để thêm kênh mới.</p>;
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void find();
      }}
    >
      <label htmlFor="channel-link" className="block text-sm font-medium text-slate-200">Link kênh, @tên kênh, hoặc link một video của kênh</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="channel-link"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="@ThePrimeTimeagen"
          autoComplete="off"
          autoCapitalize="none"
          autoFocus
          className={inputClass}
        />
        <PrimaryButton type="submit" disabled={busy || !text.trim()} className="shrink-0">{busy ? 'Đang tìm…' : 'Thêm kênh'}</PrimaryButton>
      </div>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
    </form>
  );
}

interface VideoPage {
  videos: FeedVideo[];
  total: number;
  missing?: string[];
  newest?: FeedVideo[];
}

/** One video of every channel, so a channel that posts rarely is not lost behind the others. */
function NewestOfEach({ videos }: { videos: FeedVideo[] }) {
  return (
    <section aria-labelledby="newest-of-each" className="space-y-2">
      <h2 id="newest-of-each" className="text-sm font-medium text-slate-400">Video mới nhất của từng kênh</h2>
      <ul className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-color:var(--color-slate-700)_transparent] [scrollbar-width:thin]">
        {videos.map(({ id, title, author, publishedAt }) => (
          <li key={id} className="w-40 shrink-0 snap-start">
            <Link
              href={`/dev-english/videos/watch?v=${id}`}
              className="group block space-y-1 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`}
                alt=""
                width={320}
                height={180}
                loading="lazy"
                className="aspect-video w-full rounded-lg bg-slate-800 object-cover"
              />
              <span className="line-clamp-2 text-sm font-medium leading-snug text-slate-100 group-hover:underline" lang="en">{title}</span>
              <span className="block truncate text-xs text-slate-300">{author}</span>
              <span className="block text-xs text-slate-400">{new Date(publishedAt).toLocaleDateString('vi-VN')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `channelIds` has commas between the ids. */
function Feed({ channels, channelIds }: { channels: { id: string; name: string }[]; channelIds: string }) {
  const { page, turnTo, topRef } = usePage(channelIds);
  const [list, setList] = useState<VideoPage | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const sources = useCaptionSources(list && list !== 'failed' ? list.videos.map(({ id }) => id) : []);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dev-english/videos/feed?channel=${channelIds}&page=${page}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const found = (await res.json()) as VideoPage;
        if (!controller.signal.aborted) setList(found);
      })
      .catch(() => {
        if (!controller.signal.aborted) setList('failed');
      });
    return () => controller.abort();
  }, [channelIds, page, attempt]);

  if (list === 'failed') {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-slate-300">Chưa lấy được danh sách video. Bạn vẫn mở được video bằng link.</p>
        <SecondaryButton
          onClick={() => {
            setList(null);
            setAttempt(attempt + 1);
          }}
        >
          Thử lại
        </SecondaryButton>
      </div>
    );
  }
  if (!list) return <div ref={topRef} className="min-h-96 scroll-mt-20" aria-busy="true" />;
  const { videos, total, missing = [], newest = [] } = list;
  const isMixed = channels.length > 1;
  // Videos that are also in the list below go last, so the channels missing there are seen without scrolling.
  const onPage = new Set(videos.map(({ id }) => id));
  if (total === 0) return <p className="text-sm text-slate-300">{isMixed ? 'Các kênh' : 'Kênh này'} chưa có video nào ngoài Shorts.</p>;
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-6">
      {missing.length > 0 && (
        <p role="status" className="text-sm text-slate-300">
          Chưa kiểm tra được video mới của {channels.filter(({ id }) => missing.includes(id)).map(({ name }) => name).join(', ')}.
        </p>
      )}
      {newest.length > 1 && (
        <>
          <NewestOfEach videos={[...newest.filter(({ id }) => !onPage.has(id)), ...newest.filter(({ id }) => onPage.has(id))]} />
          <h2 className="text-sm font-medium text-slate-400">Tất cả, theo ngày đăng</h2>
        </>
      )}
      <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map(({ id, title, author, publishedAt }) => (
          <li key={id} className="space-y-1">
            <Link
              href={`/dev-english/videos/watch?v=${id}`}
              className="group block space-y-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`}
                alt=""
                width={320}
                height={180}
                loading="lazy"
                className="aspect-video w-full rounded-xl bg-slate-800 object-cover"
              />
              <span className="block text-base font-semibold leading-snug text-slate-100 group-hover:underline" lang="en">{title}</span>
            </Link>
            {isMixed && <p className="text-sm text-slate-300">{author}</p>}
            <div className="flex min-h-10 items-center gap-3">
              <span className="text-sm text-slate-400">{new Date(publishedAt).toLocaleDateString('vi-VN')}</span>
              <CaptionMark id={id} sources={sources} />
              <span className="ml-auto"><LearningButton id={id} title={title} author={author} /></span>
            </div>
          </li>
        ))}
      </ul>
      <Pager
        page={page}
        total={total}
        perPage={VIDEOS_PER_PAGE}
        onChange={(next) => {
          turnTo(next);
          setList(null);
        }}
      />
    </div>
  );
}
