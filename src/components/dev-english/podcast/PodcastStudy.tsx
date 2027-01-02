'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Download, ExternalLink, Sparkles } from 'lucide-react';
import type { Episode, PodcastTranscript, VideoTranscript } from '@/types/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { getPlayedUrl, getShow, parseEpisodeLink } from '@/lib/dev-english/podcast/episodes';
import { findRecord, updateVideo } from '@/lib/dev-english/video/notes';
import { getWordsPerMinute } from '@/lib/dev-english/video/transcript';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { SectionBar } from '../SectionBar';
import { Panel, PrimaryButton, SecondaryButton, StepTitle } from '../ui';
import { SHORTCUT_SCOPE } from '../useShortcuts';
import { Insights } from '../video/Insights';
import { LearningButton } from '../video/LearningButton';
import { LineStudy } from '../video/LineStudy';
import { NoteList } from '../video/NoteList';
import { PartPractice } from '../video/PartPractice';
import { PlayerArea } from '../video/PlayerArea';
import { VideoSummaryCard } from '../video/SummaryCards';
import { Segments, SmallButton, quietIconClass } from '../video/controls';
import { useSummary } from '../video/useSummary';
import { useEpisodes } from './useEpisodes';
import { usePodcastTranscript } from './usePodcastTranscript';

const TABS = [
  { id: 'listen', label: 'Nghe' },
  { id: 'practice', label: 'Luyện đoạn' },
  { id: 'insights', label: 'Đáng học' },
  { id: 'notes', label: 'Đã lưu' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const NO_LINES: VideoTranscript['lines'] = [];
/** Whisper's times are good to about a tenth of a second. */
const PAD_SECONDS = 0.15;
/** What Workers AI asks for a minute of sound, and gives away each day. */
const NEURONS_A_MINUTE = 46.63;
const DAILY_NEURONS = 10_000;

const PROBLEM = 'Không phát được tập này. Kiểm tra lại mạng, hoặc nghe ở trang gốc.';
const PROBLEMS = { blocked: PROBLEM, missing: PROBLEM, offline: PROBLEM };

/** Opened as ?e=<episode id>, with &t=<seconds> to start at a moment. */
export function PodcastStudy() {
  const mounted = useMounted();
  const params = useSearchParams();
  const id = parseEpisodeLink(params.get('e') ?? '');
  const linkedTime = Number(params.get('t')) || 0;
  if (!mounted) return <div className="min-h-[70vh]" aria-busy="true" />;
  if (!id) return <Message title="Không có tập này" />;
  // A link from a note opens the episode at that note, even when the page was visited before.
  return <Find key={`${id}@${linkedTime}`} id={id} linkedTime={linkedTime} />;
}

function Message({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl space-y-3 px-4 py-10 sm:px-6">
      <h1 className="text-xl font-bold text-slate-100">{title}</h1>
      {children}
      <Link href="/dev-english/podcasts" className="inline-block py-1 font-medium text-indigo-400 underline">Chọn tập khác</Link>
    </div>
  );
}

/** The sound file and title come from the list of the show. */
function Find({ id, linkedTime }: { id: string; linkedTime: number }) {
  const { lists, retry } = useEpisodes(getShow(id)?.id ?? '');
  const episode = lists?.episodes.find((entry) => entry.id === id);
  if (!lists) return <div className="min-h-[70vh]" aria-busy="true" />;
  if (episode) return <Study episode={episode} linkedTime={linkedTime} />;
  if (lists.missing.length === 0) return <Message title="Không có tập này" />;
  return (
    <Message title="Chưa mở được tập này">
      <p role="alert" className="text-base text-slate-300">Trang podcast chưa trả lời, hoặc bạn đang mất mạng.</p>
      <SecondaryButton onClick={retry}>Thử lại</SecondaryButton>
    </Message>
  );
}

function Study({ episode, linkedTime }: { episode: Episode; linkedTime: number }) {
  const { id, title, show, audioUrl, url } = episode;
  const { progress, update } = useDevEnglishProgress();
  const record = findRecord(progress, id);
  const [startAt] = useState(() => linkedTime || (record && (!record.duration || record.time < record.duration - 10) ? record.time : 0));
  const captions = usePodcastTranscript(id);
  const { transcript } = captions;
  const lines = transcript?.lines ?? NO_LINES;
  const duration = episode.duration || transcript?.duration || 0;
  const [tab, setTab] = useState<Tab>('listen');
  const summary = useSummary(id, title, lines);
  const notes = Object.values(progress.notes)
    .filter((note) => note.videoId === id)
    .sort((a, b) => a.start - b.start);

  useEffect(() => {
    update((current) => updateVideo(current, id, () => ({ title, author: show, duration })));
  }, [update, id, title, show, duration]);

  const rememberTime = (time: number) => update((current) => updateVideo(current, id, () => ({ time: Math.floor(time) })));

  return (
    <div {...SHORTCUT_SCOPE} className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <header className="space-y-2">
        <SectionBar back={{ href: '/dev-english/podcasts', label: 'Podcast' }} />
        <div className="flex items-start justify-between gap-2">
          <h1 className="min-w-0 text-xl font-bold leading-snug text-slate-100 sm:text-2xl" lang="en">{title}</h1>
          <LearningButton id={id} title={title} author={show} />
        </div>
        <p className="text-sm text-slate-400">
          {show}, {new Date(episode.publishedAt).toLocaleDateString('vi-VN')}
          {lines.length > 0 && `, khoảng ${getWordsPerMinute(lines)} từ/phút. Phụ đề do AI tạo, có thể sai vài từ`}
        </p>
      </header>

      <PlayerArea
        videoId={id}
        source={{ url: getPlayedUrl(episode), soundOnly: true }}
        info={{ title, author: show, artwork: getShow(id)?.cover ?? '' }}
        startAt={startAt}
        pad={PAD_SECONDS}
        onTime={rememberTime}
        error={null}
        problems={PROBLEMS}
        link={{ href: url, label: 'Mở trang gốc' }}
        hostClass="h-20 border border-slate-800 bg-slate-900 [&_img]:hidden"
        actions={
          <>
            <a href={audioUrl} target="_blank" rel="noreferrer" aria-label="Mở file MP3" title="Mở file MP3 để tải về máy" className={quietIconClass}>
              <Download aria-hidden="true" className="h-4 w-4" />
            </a>
            <a href={url} target="_blank" rel="noreferrer" aria-label="Trang gốc của tập" title="Trang gốc của tập" className={quietIconClass}>
              <ExternalLink aria-hidden="true" className="h-4 w-4" />
            </a>
          </>
        }
      >
        {(player, below) => (
          <div className="min-w-0 space-y-4">
            <Segments
              label="Cách học"
              fill
              options={TABS.map((entry) => ({ id: entry.id, label: entry.id === 'notes' && notes.length ? `${entry.label} (${notes.length})` : entry.label }))}
              value={tab}
              onChange={setTab}
            />
            {tab === 'notes' ? (
              notes.length ? (
                <NoteList notes={notes} onPlay={(note) => player.playRange(note.start, note.end)} />
              ) : (
                <p className="text-base leading-relaxed text-slate-400">
                  Chưa có gì. Ở tab Nghe, dừng ở câu có cụm hay rồi bấm &quot;Lưu cụm&quot;.
                </p>
              )
            ) : captions.loading ? (
              <p role="status" className="text-base text-slate-400">Đang lấy phụ đề…</p>
            ) : lines.length === 0 ? (
              <MakeCaptions captions={captions} duration={duration} excerpt={episode.excerpt} />
            ) : (
              <>
                {transcript && !transcript.done && <MoreCaptions captions={captions} transcript={transcript} duration={duration} />}
                {tab === 'listen' && (
                  <>
                    {/* A summary of half an episode would be kept as that of the whole. */}
                    {transcript?.done && <VideoSummaryCard player={player} lines={lines} summary={summary} />}
                    <LineStudy player={player} below={below} videoId={id} videoTitle={title} lines={lines} />
                  </>
                )}
                {tab === 'practice' && (
                  <PartPractice player={player} below={below} videoId={id} videoTitle={title} lines={lines} record={record} summary={summary} />
                )}
                {tab === 'insights' && <Insights player={player} videoId={id} videoTitle={title} lines={lines} />}
              </>
            )}
          </div>
        )}
      </PlayerArea>
    </div>
  );
}

type Captions = ReturnType<typeof usePodcastTranscript>;

const SIGN_IN = 'Đăng nhập (nút Sync ở đầu trang) để tạo phụ đề bằng AI.';
const getCost = (seconds: number) => Math.max(1, Math.round(((seconds / 60) * NEURONS_A_MINUTE * 100) / DAILY_NEURONS));

function MakeCaptions({ captions, duration, excerpt }: { captions: Captions; duration: number; excerpt: string }) {
  const { busy, error, canMake, make, stop } = captions;
  return (
    <Panel className="space-y-4">
      <StepTitle title="Chưa có phụ đề" note="Bạn vẫn nghe được cả tập. Có phụ đề thì mới luyện từng câu, tóm tắt và lưu cụm được." />
      {excerpt && <p className="text-base leading-relaxed text-slate-300" lang="en">{excerpt}</p>}
      {canMake ? (
        <>
          <div className="flex flex-wrap gap-2">
            <PrimaryButton disabled={busy} onClick={make}>{busy ? 'AI đang nghe và chép lời…' : 'Tạo phụ đề bằng AI'}</PrimaryButton>
            {busy && <SecondaryButton onClick={stop}>Dừng</SecondaryButton>}
          </div>
          <p role="status" className="text-sm leading-relaxed text-slate-400">
            {busy
              ? 'Khoảng nửa phút là có 3 phút đầu để học ngay. Cứ mở trang này, AI sẽ chép tiếp phần sau.'
              : `Chép từng phần 3 phút, dừng lúc nào cũng được.${duration > 0 ? ` Cả tập dùng khoảng ${getCost(duration)}% lượng AI Cloudflare miễn phí trong ngày, dùng chung với phần ảnh và chat.` : ''} Làm xong thì lần sau mở là có ngay.`}
          </p>
        </>
      ) : (
        <p className="text-sm leading-relaxed text-slate-300">{SIGN_IN}</p>
      )}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
    </Panel>
  );
}

/** The captions stop somewhere in the episode. */
function MoreCaptions({ captions, transcript, duration }: { captions: Captions; transcript: PodcastTranscript; duration: number }) {
  const { busy, error, canMake, make, stop } = captions;
  const left = Math.max(0, duration - transcript.reached);
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-slate-300">
          Phụ đề đến {formatTime(transcript.reached)}
          {duration > 0 && ` / ${formatTime(duration)}`}
          {busy && ', AI đang chép tiếp…'}
        </p>
        {canMake && (
          <SmallButton
            onClick={busy ? stop : make}
            title={!busy && left > 0 ? `Phần còn lại dùng khoảng ${getCost(left)}% lượng AI miễn phí trong ngày` : undefined}
          >
            {busy ? 'Dừng' : <><Sparkles aria-hidden="true" className="h-4 w-4" /> Chép tiếp</>}
          </SmallButton>
        )}
      </div>
      {!canMake && <p className="text-sm text-slate-400">{SIGN_IN}</p>}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
    </div>
  );
}
