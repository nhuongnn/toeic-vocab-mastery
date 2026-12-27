'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, X } from 'lucide-react';
import type { FeedVideo, VideoRecord } from '@/types/dev-english';
import { videoChannels } from '@/data/dev-english/video-channels';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { MAX_ADDED_CHANNELS, addChannel, removeChannel } from '@/lib/dev-english/video/channels';
import { removeTranscript } from '@/lib/dev-english/video/transcript-store';
import { formatTime, parseVideoId } from '@/lib/dev-english/video/youtube';
import { Choice, PrimaryButton, SecondaryButton, inputClass } from '../ui';
import { CaptionMark, useCaptionSources } from './CaptionMark';
import { LearningButton } from './LearningButton';
import { SavedVideoControls } from './SavedVideoControls';
import { useVideoLibrary } from './useVideoLibrary';

const MAX_RECENT = 6;
/** Captions are looked up for this many of the latest videos. */
const MAX_MARKED = 200;
const LINK = 'text-base font-semibold text-slate-100 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

export function VideosHome() {
  const mounted = useMounted();
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-6 sm:px-6 sm:py-8">
      <header className="space-y-4">
        <Link href="/dev-english" className="inline-flex items-center gap-2 py-1 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" /> Tiếng Anh cho dev
        </Link>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">Video cho dev</h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-300">
            Nghe dev thật nói trên YouTube, xem lại từng câu, lưu cụm hay dùng và ôn lại những ngày sau.
          </p>
        </div>
      </header>
      <OpenAny />
      {mounted && <Saved />}
      {mounted && <History />}
      {mounted && <Channels />}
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
      <label htmlFor="video-link" className="block text-lg font-bold text-slate-100">Mở video bất kỳ</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="video-link"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Dán link YouTube"
          autoComplete="off"
          className={inputClass}
        />
        <PrimaryButton type="submit" disabled={!text.trim()} className="shrink-0">Mở video</PrimaryButton>
      </div>
      {failed && <p role="alert" className="text-sm text-rose-400">Đây không phải link của một video YouTube.</p>}
    </form>
  );
}

function Saved() {
  const controls = useVideoLibrary();
  const { library, error } = controls;
  if (!library?.enabled) return null;
  const rows = [
    ...library.downloads.map(({ id, title }) => ({ id, title, detail: '' })),
    ...library.saved.map(({ id, title, author, duration }) => ({ id, title, detail: `${author}, ${formatTime(duration)}` })),
  ];
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-slate-100">Đã tải về máy</h2>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      {rows.length === 0 ? (
        <p className="text-sm leading-relaxed text-slate-400">Chưa có video nào. Mở một video rồi bấm &quot;Tải về máy&quot; để xem khi không có mạng.</p>
      ) : (
        <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          {rows.map(({ id, title, detail }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
              <div className="min-w-0">
                <Link href={`/dev-english/videos/watch?v=${id}`} className={LINK} lang="en">{title || id}</Link>
                {detail && <p className="text-sm text-slate-400">{detail}</p>}
              </div>
              <SavedVideoControls id={id} controls={controls} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function History() {
  const { progress } = useDevEnglishProgress();
  const videos = Object.entries(progress.videos).sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt));
  const sources = useCaptionSources(videos.slice(0, MAX_MARKED).map(([id]) => id));
  const noteCount = Object.keys(progress.notes).length;
  const learning = videos.filter(([, { learning: marked }]) => marked);
  if (videos.length === 0 && noteCount === 0) return null;
  return (
    <>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 className="text-lg font-bold text-slate-100">Đang học</h2>
          <Link href="/dev-english/notes" className="py-2 text-sm font-medium text-indigo-400 underline">
            Sổ ghi ({noteCount} mục)
          </Link>
        </div>
        {learning.length > 0 ? (
          <VideoList videos={learning} sources={sources} />
        ) : (
          <p className="text-sm leading-relaxed text-slate-400">Bấm dấu trang ở một video để giữ video đó ở đây.</p>
        )}
      </section>
      {videos.length > learning.length && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-100">Đã xem gần đây</h2>
          <VideoList videos={videos.filter(([, { learning: marked }]) => !marked)} sources={sources} max={MAX_RECENT} />
        </section>
      )}
    </>
  );
}

function VideoList({
  videos,
  sources,
  max = Infinity,
}: {
  videos: [string, VideoRecord][];
  sources: ReturnType<typeof useCaptionSources>;
  max?: number;
}) {
  const { update } = useDevEnglishProgress();
  const [showAll, setShowAll] = useState(false);
  const forget = (id: string) => {
    update((current) => {
      const rest = { ...current.videos };
      delete rest[id];
      return { ...current, videos: rest, updatedAt: new Date().toISOString() };
    });
    void removeTranscript(id);
  };
  return (
    <>
      <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        {videos.slice(0, showAll ? undefined : max).map(([id, { title, author, time, duration, parts }]) => {
          const done = Object.values(parts).filter((part) => part.after).length;
          return (
            <li key={id} className="flex items-center justify-between gap-2 px-4 py-3">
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
              <LearningButton id={id} title={title} author={author} compact />
              <button
                type="button"
                aria-label={`Bỏ ${title || id} khỏi danh sách`}
                title="Bỏ khỏi danh sách. Các cụm đã lưu vẫn còn"
                onClick={() => forget(id)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>
      {videos.length > max && (
        <SecondaryButton aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Thu gọn' : `Xem tất cả (${videos.length} video)`}
        </SecondaryButton>
      )}
    </>
  );
}

function Channels() {
  const { progress, update } = useDevEnglishProgress();
  const [chosen, setChosen] = useState(videoChannels[0].id);
  const [isAdding, setIsAdding] = useState(false);
  const added = Object.entries(progress.channels)
    .sort(([, a], [, b]) => a.addedAt.localeCompare(b.addedAt))
    .map(([id, { name }]) => ({ id, name, noteVi: '', isAdded: true }));
  const channels = [...videoChannels.map(({ id, name, noteVi }) => ({ id, name, noteVi, isAdded: false })), ...added];
  const channel = channels.find(({ id }) => id === chosen) ?? channels[0];
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-bold text-slate-100">Video mới theo kênh</h2>
      <div className="flex flex-wrap gap-2">
        {channels.map(({ id, name }) => (
          <Choice key={id} selected={id === channel.id} onClick={() => setChosen(id)}>
            {name}
          </Choice>
        ))}
        <button
          type="button"
          aria-expanded={isAdding}
          onClick={() => setIsAdding(!isAdding)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-indigo-400 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <Plus aria-hidden="true" className="h-4 w-4" /> Thêm kênh
        </button>
      </div>
      {isAdding && (
        <AddChannel
          isFull={added.length >= MAX_ADDED_CHANNELS}
          onAdded={(id, name) => {
            update((current) => addChannel(current, id, { name, addedAt: new Date().toISOString() }));
            setChosen(id);
            setIsAdding(false);
          }}
        />
      )}
      <p className="text-sm leading-relaxed text-slate-400">
        {channel.noteVi && `${channel.noteVi}. `}Cần video cũ hơn, hãy{' '}
        <a href={`https://www.youtube.com/channel/${channel.id}/videos`} target="_blank" rel="noreferrer" className="font-medium text-indigo-400 underline">
          mở kênh trên YouTube
        </a>{' '}
        rồi dán link ở trên.
        {channel.isAdded && (
          <>
            {' '}
            <button
              type="button"
              onClick={() => update((current) => removeChannel(current, channel.id))}
              className="font-medium text-rose-400 underline"
            >
              Bỏ kênh {channel.name}
            </button>
          </>
        )}
      </p>
      <Feed key={channel.id} channelId={channel.id} />
    </section>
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
  if (isFull) return <p className="text-sm text-slate-300">Đã đủ {MAX_ADDED_CHANNELS} kênh. Bỏ bớt một kênh để thêm kênh mới.</p>;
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

function Feed({ channelId }: { channelId: string }) {
  const [videos, setVideos] = useState<FeedVideo[] | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const sources = useCaptionSources(Array.isArray(videos) ? videos.map(({ id }) => id) : []);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dev-english/videos/feed?channel=${channelId}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setVideos(((await res.json()) as { videos: FeedVideo[] }).videos);
      })
      .catch(() => {
        if (!controller.signal.aborted) setVideos('failed');
      });
    return () => controller.abort();
  }, [channelId, attempt]);

  if (videos === 'failed') {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-slate-300">Chưa lấy được danh sách video. Bạn vẫn mở được video bằng link.</p>
        <SecondaryButton
          onClick={() => {
            setVideos(null);
            setAttempt(attempt + 1);
          }}
        >
          Thử lại
        </SecondaryButton>
      </div>
    );
  }
  if (!videos) return <div className="min-h-96" aria-busy="true" />;
  if (videos.length === 0) return <p className="text-sm text-slate-300">Kênh này chưa có video nào ngoài Shorts.</p>;
  return (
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
            <span className="block text-sm text-slate-400">
              {new Date(publishedAt).toLocaleDateString('vi-VN', { dateStyle: 'medium' })}
            </span>
          </Link>
          <div className="flex min-h-10 items-center justify-between gap-2">
            <CaptionMark id={id} sources={sources} />
            <span className="ml-auto"><LearningButton id={id} title={title} author={author} compact /></span>
          </div>
        </li>
      ))}
    </ul>
  );
}
