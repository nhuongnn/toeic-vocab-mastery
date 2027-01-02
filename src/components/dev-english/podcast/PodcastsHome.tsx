'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Captions, CaptionsOff, X } from 'lucide-react';
import type { Episode, PodcastCaptions, VideoRecord } from '@/types/dev-english';
import { podcastShows } from '@/data/dev-english/podcasts';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { findShow, getListenHref, parseEpisodeLink, searchEpisodes } from '@/lib/dev-english/podcast/episodes';
import { forgetRecord } from '@/lib/dev-english/video/notes';
import { removeStoredSummary } from '@/lib/dev-english/video/summary-store';
import { removeTranscript } from '@/lib/dev-english/video/transcript-store';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { SectionBar } from '../SectionBar';
import { TabList, getPanelProps } from '../TabList';
import { SecondaryButton, inputClass } from '../ui';
import { useRows } from '../usePaging';
import { LearningButton } from '../video/LearningButton';
import { IconButton } from '../video/controls';
import { useEpisodes, usePodcastCaptions } from './useEpisodes';

const LIST = 'divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900';
const LINK = 'text-base font-semibold text-slate-100 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

export function PodcastsHome() {
  const mounted = useMounted();
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <SectionBar current="podcasts" />
        <h1 className="sr-only">Podcast cho dev</h1>
      </header>
      <OpenAny />
      {mounted && <PodcastTabs />}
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
        const id = parseEpisodeLink(text);
        setFailed(!id);
        if (id) router.push(getListenHref(id));
      }}
    >
      <label htmlFor="episode-link" className="sr-only">Mở tập bằng link</label>
      <div className="relative max-w-xl">
        <input
          id="episode-link"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Dán link tập của softskills.audio hoặc changelog.com"
          autoComplete="off"
          className={`${inputClass} pr-14`}
        />
        <IconButton label="Mở tập" type="submit" disabled={!text.trim()} on={Boolean(text.trim())} className="absolute inset-y-0 right-2 my-auto">
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </IconButton>
      </div>
      {failed && <p role="alert" className="text-sm text-rose-400">Đây không phải link một tập của hai trang này.</p>}
    </form>
  );
}

const TABS = [
  { id: 'latest', label: 'Mới nhất' },
  { id: 'shows', label: 'Theo chương trình' },
  { id: 'learning', label: 'Đang học' },
  { id: 'recent', label: 'Gần đây' },
] as const;
type TabId = (typeof TABS)[number]['id'];

/** Kept until the page is reloaded, so coming back from an episode shows the same list. */
let lastTab: TabId = 'latest';
let lastShow = podcastShows[0].id;

const ACTIVE_SHOWS = podcastShows.filter(({ ended }) => !ended).map(({ id }) => id).join();

function PodcastTabs() {
  const { progress } = useDevEnglishProgress();
  const captions = usePodcastCaptions();
  const [active, setActive] = useState<TabId>(lastTab);
  useEffect(() => {
    lastTab = active;
  }, [active]);
  const records = Object.entries(progress.podcasts).sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt));
  const learning = records.filter(([, record]) => record.learning);
  const recent = records.filter(([, record]) => !record.learning);
  const panel = (id: TabId) => getPanelProps('podcasts', id, active);
  return (
    <div className="space-y-5">
      <TabList name="podcasts" label="Danh sách podcast" tabs={TABS} active={active} onChange={setActive} />
      <div {...panel('latest')}>
        <EpisodeList list="podcasts-latest" showIds={ACTIVE_SHOWS} captions={captions} mixed />
      </div>
      <div {...panel('shows')}>
        <Shows captions={captions} />
      </div>
      <div {...panel('learning')}>
        {learning.length > 0 ? (
          <RecordList list="podcasts-learning" records={learning} captions={captions} />
        ) : (
          <p className="text-sm leading-relaxed text-slate-400">Bấm dấu trang ở một tập để giữ tập đó ở đây.</p>
        )}
      </div>
      <div {...panel('recent')}>
        {recent.length > 0 ? (
          <RecordList list="podcasts-recent" records={recent} captions={captions} />
        ) : (
          <p className="text-sm leading-relaxed text-slate-400">Tập bạn đã mở mà không đánh dấu đang học sẽ nằm ở đây.</p>
        )}
      </div>
    </div>
  );
}

function Shows({ captions }: { captions: PodcastCaptions | null }) {
  const [chosen, setChosen] = useState(lastShow);
  const [query, setQuery] = useState('');
  const show = findShow(chosen) ?? podcastShows[0];
  const options = (ended: boolean) =>
    podcastShows.filter((entry) => Boolean(entry.ended) === ended).map(({ id, name }) => <option key={id} value={id}>{name}</option>);
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          aria-label="Chương trình"
          value={show.id}
          onChange={(event) => {
            lastShow = event.target.value;
            setChosen(event.target.value);
          }}
          className="h-10 min-w-0 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 sm:w-64"
        >
          <optgroup label="Đang ra tập mới">{options(false)}</optgroup>
          <optgroup label="Đã dừng, vẫn nghe lại được">{options(true)}</optgroup>
        </select>
        <input
          type="search"
          aria-label="Tìm tập"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm tập, ví dụ: promotion, postgres, interview"
          autoComplete="off"
          className="h-10 min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
        />
      </div>
      <p className="text-sm leading-relaxed text-slate-400">
        {show.noteVi}.{' '}
        <a href={show.site} target="_blank" rel="noreferrer" className="font-medium text-indigo-400 underline">Trang của chương trình</a>
      </p>
      {/* A new search starts again at the first page. */}
      <EpisodeList key={`${show.id} ${query.trim()}`} list={`podcasts ${show.id} ${query.trim()}`} showIds={show.id} query={query} captions={captions} />
    </div>
  );
}

function CaptionState({ id, captions }: { id: string; captions: PodcastCaptions | null }) {
  if (!captions) return null;
  const found = captions[id];
  const Icon = found ? Captions : CaptionsOff;
  return (
    <span className={`inline-flex items-center gap-1.5 ${found ? 'font-medium text-emerald-400' : 'text-slate-400'}`}>
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      {!found ? 'Chưa có phụ đề' : found.done ? 'Có phụ đề' : `Phụ đề đến ${formatTime(found.reached)}`}
    </span>
  );
}

/** `showIds` has commas between the ids. */
function EpisodeList({
  list,
  showIds,
  query = '',
  captions,
  mixed = false,
}: {
  list: string;
  showIds: string;
  query?: string;
  captions: PodcastCaptions | null;
  /** Say which show each episode is from. */
  mixed?: boolean;
}) {
  const { lists, retry } = useEpisodes(showIds);
  const { rows, topRef, pager } = useRows<Episode>(list, searchEpisodes(lists?.episodes ?? [], query));
  if (!lists) return <div className="min-h-96" aria-busy="true" />;
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-3">
      {lists.missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-slate-300">Chưa lấy được tập của {lists.missing.map((id) => findShow(id)?.name).join(', ')}.</p>
          <SecondaryButton onClick={retry}>Thử lại</SecondaryButton>
        </div>
      )}
      {rows.length === 0 && lists.missing.length === 0 && <p role="status" className="text-sm text-slate-300">Không có tập nào khớp.</p>}
      {rows.length > 0 && (
        <ul className={LIST}>
          {rows.map(({ id, title, show, publishedAt, duration, excerpt }) => (
            <li key={id} className="flex items-start justify-between gap-2 px-4 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <Link href={getListenHref(id)} className={LINK} lang="en">{title}</Link>
                {excerpt && <p className="line-clamp-2 text-sm leading-relaxed text-slate-300" lang="en">{excerpt}</p>}
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
                  {mixed && <span>{show}</span>}
                  <span>{new Date(publishedAt).toLocaleDateString('vi-VN')}</span>
                  {duration > 0 && <span>{formatTime(duration)}</span>}
                  <CaptionState id={id} captions={captions} />
                </p>
              </div>
              <LearningButton id={id} title={title} author={show} />
            </li>
          ))}
        </ul>
      )}
      {pager}
    </div>
  );
}

/** Episodes the learner opened or marked. */
function RecordList({ list, records, captions }: { list: string; records: [string, VideoRecord][]; captions: PodcastCaptions | null }) {
  const { update } = useDevEnglishProgress();
  const { rows, topRef, pager } = useRows(list, records);
  const forget = (id: string) => {
    update((current) => forgetRecord(current, id));
    void removeTranscript(id);
    removeStoredSummary(id);
  };
  return (
    <div ref={topRef} className="scroll-mt-20 space-y-3">
      <ul className={LIST}>
        {rows.map(([id, { title, author, time, duration, parts }]) => {
          const done = Object.values(parts).filter((part) => part.after).length;
          return (
            <li key={id} className="flex items-center justify-between gap-1 px-4 py-2.5">
              <div className="min-w-0 flex-1 space-y-0.5">
                <Link href={getListenHref(id)} className={LINK} lang="en">{title || id}</Link>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
                  <span>{author}</span>
                  <span>
                    {formatTime(time)}
                    {duration > 0 && ` / ${formatTime(duration)}`}
                  </span>
                  {done > 0 && <span>đã luyện {done} đoạn</span>}
                  <CaptionState id={id} captions={captions} />
                </p>
              </div>
              <LearningButton id={id} title={title} author={author} />
              <IconButton label={`Bỏ ${title || id} khỏi danh sách`} title="Bỏ khỏi danh sách. Các cụm đã lưu vẫn còn" onClick={() => forget(id)}>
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
