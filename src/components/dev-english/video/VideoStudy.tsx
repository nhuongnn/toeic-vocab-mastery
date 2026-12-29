'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FileMusic, Headphones, Repeat } from 'lucide-react';
import type { VideoTranscript } from '@/types/dev-english';
import { useAuth } from '@/contexts/AuthContext';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { useMounted } from '@/hooks/useMounted';
import { updateVideo } from '@/lib/dev-english/video/notes';
import { readTranscript, storeTranscript } from '@/lib/dev-english/video/transcript-store';
import { getWordsPerMinute, parseCaptionText } from '@/lib/dev-english/video/transcript';
import { parseVideoId } from '@/lib/dev-english/video/youtube';
import { SectionBar } from '../SectionBar';
import { Panel, PrimaryButton, SecondaryButton, StepTitle, inputClass } from '../ui';
import { SHORTCUT_SCOPE } from '../useShortcuts';
import { LearningButton } from './LearningButton';
import { Insights } from './Insights';
import { LineStudy } from './LineStudy';
import { NoteList } from './NoteList';
import { PartPractice } from './PartPractice';
import { SavedVideoControls } from './SavedVideoControls';
import { IconButton, Segments, quietIconClass } from './controls';
import { VideoSummaryCard } from './SummaryCards';
import { useSummary } from './useSummary';
import { getFileUrl, useVideoLibrary } from './useVideoLibrary';
import { useVideoPlayer, type VideoPlayer } from './useVideoPlayer';

const TABS = [
  { id: 'watch', label: 'Xem' },
  { id: 'practice', label: 'Luyện đoạn' },
  { id: 'insights', label: 'Đáng học' },
  { id: 'notes', label: 'Đã lưu' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const RATES = [0.75, 1, 1.25].map((rate) => ({ id: rate, label: `${String(rate).replace('.', ',')}x` }));
const SAVE_EVERY_MS = 5000;
const NO_LINES: VideoTranscript['lines'] = [];
/** Gemini's times are off by up to a second. Hearing a neighbouring word beats losing one. */
const AI_PAD_SECONDS = 0.4;

/** Opened as ?v=<YouTube id>, with &t=<seconds> to start at a moment. */
export function VideoStudy() {
  const mounted = useMounted();
  const params = useSearchParams();
  const videoId = parseVideoId(params.get('v') ?? '');
  const linkedTime = Number(params.get('t')) || 0;
  if (!mounted) return <div className="min-h-[70vh]" aria-busy="true" />;
  if (!videoId) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 px-4 py-10 sm:px-6">
        <h1 className="text-xl font-bold text-slate-100">Không có video này</h1>
        <Link href="/dev-english/videos" className="inline-block py-1 font-medium text-indigo-400 underline">Chọn video khác</Link>
      </div>
    );
  }
  // A link from a note opens the video at that note, even when the page was visited before.
  return <Study key={`${videoId}@${linkedTime}`} videoId={videoId} linkedTime={linkedTime} />;
}

type Loaded = { transcript: VideoTranscript | null; error: string | null };

function useTranscript(videoId: string) {
  const [state, setState] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await readTranscript(videoId);
      let result: Loaded = { transcript: stored ?? null, error: null };
      // YouTube's own captions may have arrived since Gemini wrote these.
      if (!stored || stored.source === 'ai') {
        try {
          const res = await fetch(`/api/dev-english/videos/${videoId}/transcript`);
          const data = (await res.json()) as VideoTranscript & { error?: string };
          if (!res.ok) throw new Error(data.error);
          if (data.lines.length || !stored) result = { transcript: data, error: null };
          if (data.lines.length) void storeTranscript(data);
        } catch (err) {
          const isOffline = err instanceof TypeError;
          const message = !isOffline && err instanceof Error && err.message;
          if (!stored) result = { transcript: null, error: message || 'Không lấy được phụ đề. Kiểm tra lại mạng.' };
        }
      }
      if (!cancelled) setState(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [videoId, attempt]);

  return {
    state,
    retry: () => {
      setState(null);
      setAttempt(attempt + 1);
    },
    paste: (transcript: VideoTranscript) => {
      setState({ transcript, error: null });
      void storeTranscript(transcript);
    },
  };
}

function Study({ videoId, linkedTime }: { videoId: string; linkedTime: number }) {
  const { progress, update } = useDevEnglishProgress();
  const record = progress.videos[videoId];
  const [startAt] = useState(() => linkedTime || (record && (!record.duration || record.time < record.duration - 10) ? record.time : 0));
  const { state, retry, paste } = useTranscript(videoId);
  const controls = useVideoLibrary();
  const isSaved = controls.library?.saved.some((video) => video.id === videoId) ?? false;
  // Wait for the answer, so a saved video does not first load from YouTube.
  const [libraryLate, setLibraryLate] = useState(false);
  const [tab, setTab] = useState<Tab>('watch');
  const [listening, setListening] = useState(false);
  const savedUrl = isSaved ? getFileUrl(videoId) : null;
  const transcript = state?.transcript ?? null;
  const lines = transcript?.lines ?? NO_LINES;
  const title = transcript?.title || record?.title || 'Video YouTube';
  const summary = useSummary(videoId, title, lines);
  const notes = Object.values(progress.notes)
    .filter((note) => note.videoId === videoId)
    .sort((a, b) => a.start - b.start);

  useEffect(() => {
    const timer = setTimeout(() => setLibraryLate(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  // The title goes into the history as soon as it is known.
  useEffect(() => {
    if (!transcript?.title) return;
    const { title: name, author, duration } = transcript;
    update((current) => updateVideo(current, videoId, () => ({ title: name, author, duration })));
  }, [transcript, update, videoId]);

  const rememberTime = (time: number) => update((current) => updateVideo(current, videoId, () => ({ time: Math.floor(time) })));

  return (
    <div {...SHORTCUT_SCOPE} className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <header className="space-y-2">
        <SectionBar back={{ href: '/dev-english/videos', label: 'Video' }} />
        <div className="flex items-start justify-between gap-2">
          <h1 className="min-w-0 text-xl font-bold leading-snug text-slate-100 sm:text-2xl" lang="en">{title}</h1>
          <LearningButton id={videoId} title={transcript?.title ?? ''} author={transcript?.author ?? ''} />
        </div>
        {transcript && (
          <p className="text-sm text-slate-400">
            {transcript.author}
            {lines.length > 0 && `, khoảng ${getWordsPerMinute(lines)} từ/phút`}
            {lines.length > 0 && transcript.source === 'auto' && '. Phụ đề tự động, có thể sai vài từ'}
            {lines.length > 0 && transcript.source === 'ai' && '. Phụ đề do AI tạo, có thể sai vài từ và lệch thời gian một chút'}
          </p>
        )}
      </header>

      {controls.library || libraryLate ? (
        <PlayerArea
          videoId={videoId}
          url={savedUrl}
          soundOnly={listening && isSaved}
          title={title}
          author={transcript?.author || record?.author || ''}
          startAt={startAt}
          pad={transcript?.source === 'ai' ? AI_PAD_SECONDS : 0}
          onTime={rememberTime}
          error={controls.error}
          actions={
            <>
              {isSaved && (
                <>
                  <IconButton
                    label="Chỉ nghe"
                    hint="khoá màn hình vẫn phát"
                    aria-pressed={listening}
                    on={listening}
                    onClick={() => setListening(!listening)}
                  >
                    <Headphones aria-hidden="true" className="h-4 w-4" />
                  </IconButton>
                  <a
                    href={`/api/dev-english/videos/library/${videoId}/audio`}
                    download
                    aria-label="Tải file âm thanh"
                    title="Tải file âm thanh"
                    className={quietIconClass}
                  >
                    <FileMusic aria-hidden="true" className="h-4 w-4" />
                  </a>
                </>
              )}
              <SavedVideoControls id={videoId} controls={controls} />
            </>
          }
        >
          {(player, below) => (
            <div className="min-w-0 space-y-4">
              <Segments
                label="Cách học"
                fill
                options={TABS.map(({ id, label }) => ({ id, label: id === 'notes' && notes.length ? `${label} (${notes.length})` : label }))}
                value={tab}
                onChange={setTab}
              />
              {tab === 'notes' ? (
                notes.length ? (
                  <NoteList notes={notes} onPlay={(note) => player.playRange(note.start, note.end)} />
                ) : (
                  <p className="text-base leading-relaxed text-slate-400">
                    Chưa có gì. Ở tab Xem, dừng ở câu có cụm hay rồi bấm &quot;Lưu cụm&quot;.
                  </p>
                )
              ) : !state ? (
                <p role="status" className="text-base text-slate-400">Đang lấy phụ đề…</p>
              ) : lines.length === 0 ? (
                <MissingCaptions
                  videoId={videoId}
                  player={player}
                  onMade={paste}
                  reason={state.error}
                  onRetry={retry}
                  onPaste={(pasted) =>
                    paste({
                      videoId,
                      title: transcript?.title || record?.title || '',
                      author: transcript?.author || record?.author || '',
                      duration: transcript?.duration || Math.ceil(pasted[pasted.length - 1].end),
                      source: 'pasted',
                      lines: pasted,
                    })
                  }
                />
              ) : (
                <>
                  {tab === 'watch' && (
                    <>
                      <VideoSummaryCard player={player} lines={lines} summary={summary} />
                      <LineStudy player={player} below={below} videoId={videoId} videoTitle={title} lines={lines} />
                    </>
                  )}
                  {tab === 'practice' && (
                    <PartPractice player={player} below={below} videoId={videoId} videoTitle={title} lines={lines} record={record} summary={summary} />
                  )}
                  {tab === 'insights' && <Insights player={player} videoId={videoId} videoTitle={title} lines={lines} />}
                </>
              )}
            </div>
          )}
        </PlayerArea>
      ) : (
        <div className="aspect-video max-w-3xl rounded-2xl bg-slate-900" aria-busy="true" />
      )}
    </div>
  );
}

const PROBLEMS = {
  blocked: 'Chủ video không cho phát trên trang khác. Bạn có thể tải video về máy, hoặc mở trên YouTube.',
  missing: 'Không phát được video này. Có thể nó đã bị gỡ hoặc ở chế độ riêng tư.',
  offline: 'Chưa kết nối được YouTube. Khi không có mạng, chỉ xem được video đã tải về máy.',
};

function PlayerArea({
  videoId,
  url,
  soundOnly,
  title,
  author,
  startAt,
  pad,
  onTime,
  actions,
  error,
  children,
}: {
  videoId: string;
  url: string | null;
  soundOnly: boolean;
  title: string;
  author: string;
  startAt: number;
  pad: number;
  onTime: (time: number) => void;
  /** Shown at the end of the bar under the video. */
  actions: React.ReactNode;
  error: string | null;
  /** `below` is the place under the video, for controls that belong next to it. */
  children: (player: VideoPlayer, below: HTMLElement | null) => React.ReactNode;
}) {
  const { hostRef, player } = useVideoPlayer(
    videoId,
    url ? { url, soundOnly } : null,
    startAt,
    { title, author, artwork: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` },
    pad
  );
  const [below, setBelow] = useState<HTMLElement | null>(null);
  const onTimeRef = useRef(onTime);
  useEffect(() => {
    onTimeRef.current = onTime;
  });

  const { playing, getPosition } = player;
  useEffect(() => {
    if (!playing) return;
    const save = () => onTimeRef.current(getPosition());
    const timer = setInterval(save, SAVE_EVERY_MS);
    return () => {
      clearInterval(timer);
      save();
    };
  }, [playing, getPosition]);

  return (
    // Without the list of sentences there is one column, as wide as the window's height allows with the controls in sight.
    <div className="group/study grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:has-[[data-list-hidden]]:mx-auto lg:has-[[data-list-hidden]]:max-w-[max(48rem,calc((100dvh-20rem)*16/9))] lg:has-[[data-list-hidden]]:grid-cols-1">
      <div className="space-y-2 lg:sticky lg:top-20 lg:group-has-[[data-list-hidden]]/study:static">
        <div ref={hostRef} className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black [&_iframe]:h-full [&_iframe]:w-full" />
        {player.problem && (
          <p role="alert" className="text-sm leading-relaxed text-rose-400">
            {PROBLEMS[player.problem]}{' '}
            <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer" className="font-medium underline">
              Mở trên YouTube
            </a>
          </p>
        )}
        <div ref={setBelow} className="empty:hidden" />
        <div className="flex flex-wrap items-center gap-1">
          <Segments label="Tốc độ" options={RATES} value={player.rate} onChange={player.setRate} />
          <IconButton
            label="Lặp lại video"
            hint="hết video thì phát lại từ đầu"
            aria-pressed={player.repeat}
            on={player.repeat}
            onClick={() => player.setRepeat(!player.repeat)}
            className="ml-1"
          >
            <Repeat aria-hidden="true" className="h-4 w-4" />
          </IconButton>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1">{actions}</div>
        </div>
        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      </div>
      {children(player, below)}
    </div>
  );
}

function MissingCaptions({
  videoId,
  player,
  onMade,
  reason,
  onRetry,
  onPaste,
}: {
  videoId: string;
  player: VideoPlayer;
  onMade: (transcript: VideoTranscript) => void;
  reason: string | null;
  onRetry: () => void;
  onPaste: (lines: VideoTranscript['lines']) => void;
}) {
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const use = (raw: string) => {
    const lines = parseCaptionText(raw);
    setFailed(lines.length === 0);
    if (lines.length) onPaste(lines);
  };
  return (
    <Panel className="space-y-4">
      <StepTitle title="Chưa có phụ đề" note={reason ?? 'YouTube không trả về phụ đề tiếng Anh cho video này. Bạn vẫn xem được video.'} />
      <AiCaptions videoId={videoId} player={player} onMade={onMade} />
      <SecondaryButton onClick={onRetry}>Thử lấy lại từ YouTube</SecondaryButton>
      <p className="text-sm leading-relaxed text-slate-300">
        Mở video này một lần trong app chạy trên máy của bạn thì ở đây cũng có phụ đề gốc. Hoặc tự thêm: trên YouTube, mở phần mô tả, bấm &quot;Show transcript&quot;, chép toàn bộ rồi dán vào đây. File .srt hay .vtt
        cũng được.
      </p>
      <textarea
        aria-label="Nội dung phụ đề"
        rows={6}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={'0:00\nHello everyone\n0:03\nWelcome back'}
        className={inputClass}
      />
      {failed && <p role="alert" className="text-sm text-rose-400">Không đọc được. Nội dung cần có mốc thời gian như 0:15.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <PrimaryButton disabled={!text.trim()} onClick={() => use(text)}>Dùng phụ đề này</PrimaryButton>
        <label className="cursor-pointer py-2 text-sm font-medium text-indigo-400 underline focus-within:outline-2 focus-within:outline-indigo-500">
          Chọn file .srt, .vtt
          <input
            type="file"
            accept=".srt,.vtt,.txt"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void file.text().then(use);
            }}
          />
        </label>
      </div>
    </Panel>
  );
}

function AiCaptions({
  videoId,
  player,
  onMade,
}: {
  videoId: string;
  player: VideoPlayer;
  onMade: (transcript: VideoTranscript) => void;
}) {
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const make = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/dev-english/videos/${videoId}/transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ duration: player.getDuration() }),
      });
      const data = (await res.json().catch(() => ({}))) as VideoTranscript & { error?: string };
      if (!res.ok) throw new Error(data.error || 'AI chưa tạo được phụ đề. Thử lại sau ít phút.');
      onMade(data);
    } catch (err) {
      setError(err instanceof TypeError || !(err instanceof Error) ? 'Mất kết nối. Thử lại nhé.' : err.message);
      setBusy(false);
    }
  };

  if (!session) {
    return <p className="text-sm leading-relaxed text-slate-300">Đăng nhập (nút Sync ở đầu trang) để tạo phụ đề bằng AI.</p>;
  }
  return (
    <div className="space-y-2">
      <PrimaryButton disabled={busy || !player.ready} onClick={() => void make()}>
        {busy ? 'AI đang nghe và chép lời…' : 'Tạo phụ đề bằng AI'}
      </PrimaryButton>
      <p role="status" className="text-sm leading-relaxed text-slate-400">
        {busy
          ? 'Thường mất dưới 1 phút, video gần 1 giờ mất vài phút. Đừng đóng trang này.'
          : 'Mỗi video tính một lượt AI. Làm xong thì lần sau mở là có ngay.'}
      </p>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
    </div>
  );
}
