'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Loader2, Play, Repeat, Square } from 'lucide-react';
import type { ClipLine, DevSession, MissReason, SessionRecord } from '@/types/dev-english';
import { checkDictation, countWords } from '@/lib/dev-english/text';
import { getDictationPercent } from '@/lib/dev-english/progress';
import { useClipPlayer } from './useClipPlayer';
import { Choice, Panel, PrimaryButton, SecondaryButton, StepTitle, Verdict, inputClass, typingProps } from './ui';

interface Props {
  session: DevSession;
  record: SessionRecord;
  onChange: (change: (record: SessionRecord) => Partial<SessionRecord>) => void;
  onDone: () => void;
}

const REASONS: { id: MissReason; label: string }[] = [
  { id: 'new-word', label: 'Từ lạ, chưa biết' },
  { id: 'reduced-sound', label: 'Biết từ nhưng âm bị nuốt' },
  { id: 'too-fast', label: 'Nói quá nhanh' },
];

const RATES = [0.8, 0.9, 1];

const RATINGS = [
  { id: 'most', label: 'Gần hết' },
  { id: 'half', label: 'Khoảng một nửa' },
  { id: 'little', label: 'Vẫn còn khó' },
] as const;

type Stage = 'first' | 'dictation' | 'transcript' | 'again';

const STAGES: { id: Stage; label: string }[] = [
  { id: 'first', label: 'Nghe lần đầu' },
  { id: 'dictation', label: 'Chép chính tả' },
  { id: 'transcript', label: 'Xem lại' },
  { id: 'again', label: 'Nghe lại' },
];

export function ListeningStep({ session, record, onChange, onDone }: Props) {
  const { clip } = session;
  const player = useClipPlayer(clip);
  const start = clip.lines[0].start;
  const end = clip.lines[clip.lines.length - 1].end;
  const targets = clip.lines.flatMap((line, index) => (line.dictation ? [index] : []));
  const firstOpen = targets.findIndex((index) => !record.dictation[index]);

  const [stage, setStage] = useState<Stage>(() => {
    if (record.relisten) return 'again';
    if (firstOpen === -1) return 'transcript';
    return record.gist === undefined ? 'first' : 'dictation';
  });
  const [rate, setRate] = useState(1);
  const busy = player.status === 'loading' || player.status === 'playing';

  const goTo = (next: Stage) => {
    player.stop();
    setStage(next);
  };

  const rateChoices = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-slate-400">Tốc độ</span>
      {RATES.map((value) => (
        <Choice key={value} selected={rate === value} onClick={() => setRate(value)}>
          {value}x
        </Choice>
      ))}
    </div>
  );

  const playAll = (
    <PrimaryButton onClick={() => (busy ? player.stop() : void player.play(start, end, { rate }))}>
      {player.status === 'loading' ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : busy ? (
        <Square className="h-4 w-4" />
      ) : (
        <Play className="h-4 w-4" />
      )}
      {player.status === 'loading' ? 'Đang tải' : busy ? 'Dừng' : `Nghe cả đoạn (${Math.round(end - start)} giây)`}
    </PrimaryButton>
  );

  return (
    <div className="space-y-5">
      <StepTitle
        title={clip.titleVi}
        note={`${clip.speaker} nói trong ${clip.show}, khoảng ${clip.wordsPerMinute} từ/phút.`}
      />

      <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {STAGES.map(({ id, label }, index) => (
          <li
            key={id}
            aria-current={stage === id ? 'step' : undefined}
            className={stage === id ? 'font-semibold text-indigo-400' : 'text-slate-500'}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>

      {player.status === 'error' && (
        <Verdict ok={false}>
          Không tải được audio. Kiểm tra mạng rồi bấm nghe lại, hoặc{' '}
          <a className="font-semibold underline" href={clip.episodeUrl} target="_blank" rel="noreferrer">
            mở tập gốc
          </a>
          .
        </Verdict>
      )}

      {stage === 'first' && (
        <FirstListen
          session={session}
          saved={record.gist}
          controls={playAll}
          onSave={(gist) => onChange(() => ({ gist }))}
          onNext={() => goTo('dictation')}
        />
      )}

      {stage === 'dictation' && (
        <Dictation
          lines={clip.lines}
          targets={targets}
          initial={Math.max(0, firstOpen)}
          saved={record.dictation}
          rateChoices={rateChoices}
          status={player.status}
          onPlay={(line) => (busy ? player.stop() : void player.play(line.start, line.end, { rate }))}
          onSave={(index, entry) =>
            onChange((current) => ({ dictation: { ...current.dictation, [index]: { ...current.dictation[index], ...entry } } }))
          }
          onMove={player.stop}
          onDone={() => goTo('transcript')}
        />
      )}

      {stage === 'transcript' && (
        <Transcript
          session={session}
          record={record}
          time={player.status === 'playing' ? player.time : null}
          rateChoices={rateChoices}
          controls={playAll}
          onPlay={(line, loop) => void player.play(line.start, line.end, { rate, loop })}
          onStop={player.stop}
          onNext={() => {
            setRate(1);
            goTo('again');
          }}
        />
      )}

      {stage === 'again' && (
        <Panel className="space-y-5">
          <p className="text-sm leading-relaxed text-slate-300">
            Nghe lại cả đoạn, không nhìn chữ. Lần này bạn hiểu được bao nhiêu?
          </p>
          {playAll}
          <div className="flex flex-wrap gap-2">
            {RATINGS.map(({ id, label }) => (
              <Choice key={id} selected={record.relisten === id} onClick={() => onChange(() => ({ relisten: id }))}>
                {label}
              </Choice>
            ))}
          </div>
          {record.relisten === 'little' && (
            <p className="text-sm leading-relaxed text-slate-400">
              Không sao. Quay lại bước Xem lại, lặp từng câu ở 0.8x rồi tăng dần, hoặc học tiếp và nghe lại đoạn này ngày mai.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <SecondaryButton onClick={() => goTo('transcript')}>Xem lại transcript</SecondaryButton>
            <PrimaryButton
              disabled={!record.relisten}
              onClick={() => {
                player.stop();
                onDone();
              }}
            >
              Sang từ vựng
            </PrimaryButton>
          </div>
        </Panel>
      )}
    </div>
  );
}

function FirstListen({
  session,
  saved,
  controls,
  onSave,
  onNext,
}: {
  session: DevSession;
  saved: string | undefined;
  controls: React.ReactNode;
  onSave: (gist: string) => void;
  onNext: () => void;
}) {
  const [text, setText] = useState(saved ?? '');
  const answered = saved !== undefined;
  return (
    <Panel className="space-y-5">
      <p className="text-sm leading-relaxed text-slate-300">
        Nghe một hoặc hai lần. Chưa cần hiểu hết, chỉ cần nắm chuyện gì đã xảy ra.
      </p>
      {controls}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(text.trim());
        }}
      >
        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">Ý chính, gõ một câu tiếng Anh</span>
          <textarea
            {...typingProps}
            className={inputClass}
            rows={2}
            value={text}
            readOnly={answered}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        {!answered && (
          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" disabled={countWords([text]) < 3}>
              So với câu gợi ý
            </PrimaryButton>
            <SecondaryButton onClick={() => onSave('')}>Chưa nghe ra</SecondaryButton>
          </div>
        )}
      </form>
      {answered && (
        <>
          <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <p className="text-base text-slate-100" lang="en">
              {session.clip.gistEn}
            </p>
            <p className="text-sm text-slate-400">{session.clip.gistVi}</p>
          </div>
          <PrimaryButton onClick={onNext}>Sang chép chính tả</PrimaryButton>
        </>
      )}
    </Panel>
  );
}

function Dictation({
  lines,
  targets,
  initial,
  saved,
  rateChoices,
  status,
  onPlay,
  onSave,
  onMove,
  onDone,
}: {
  lines: ClipLine[];
  targets: number[];
  initial: number;
  saved: SessionRecord['dictation'];
  rateChoices: React.ReactNode;
  status: string;
  onPlay: (line: ClipLine) => void;
  onSave: (index: number, entry: Partial<SessionRecord['dictation'][string]>) => void;
  onMove: () => void;
  onDone: () => void;
}) {
  const [position, setPosition] = useState(initial);
  const [text, setText] = useState('');
  const index = targets[position];
  const line = lines[index];
  const entry = saved[index];
  const result = entry ? checkDictation(line.text, entry.input) : null;
  const missed = result ? result.total - result.correct : 0;
  const isLast = position === targets.length - 1;

  return (
    <Panel className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-200">
          Câu {position + 1}/{targets.length}
        </p>
        {rateChoices}
      </div>
      <PrimaryButton onClick={() => onPlay(line)}>
        {status === 'loading' ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : status === 'playing' ? (
          <Square className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
        {status === 'loading' ? 'Đang tải' : status === 'playing' ? 'Dừng' : 'Nghe câu này'}
      </PrimaryButton>

      {!result && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const checked = checkDictation(line.text, text);
            onSave(index, { input: text.trim(), correct: checked.correct, total: checked.total });
          }}
        >
          <label className="block space-y-2">
            <span className="text-sm text-slate-400">Gõ lại câu vừa nghe. Không cần viết hoa hay dấu câu.</span>
            <input
              {...typingProps}
              key={index}
              autoFocus
              className={inputClass}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" disabled={!text.trim()}>
              Kiểm tra
            </PrimaryButton>
            <SecondaryButton type="submit">Xem đáp án</SecondaryButton>
          </div>
        </form>
      )}

      {result && (
        <div className="space-y-4">
          <Verdict ok={missed === 0}>
            <p className="text-lg leading-relaxed" lang="en">
              {result.words.map((word, at) => (
                <React.Fragment key={at}>
                  {at > 0 && ' '}
                  {word.ok ? word.text : <mark className="bg-transparent font-bold text-inherit underline decoration-rose-500 decoration-2 underline-offset-4">{word.text}</mark>}
                </React.Fragment>
              ))}
            </p>
            {entry.input && (
              <p className="mt-2 text-sm text-slate-400">
                Bạn gõ: <span lang="en">{entry.input}</span>
              </p>
            )}
            <p className="mt-2 font-medium">
              {missed === 0 ? 'Đúng hết.' : `Đúng ${result.correct}/${result.total} từ. Nghe lại và chú ý từ gạch chân.`}
            </p>
          </Verdict>
          {missed > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-slate-300">Vì sao bạn hụt chỗ đó?</p>
              <div className="flex flex-wrap gap-2">
                {REASONS.map(({ id, label }) => (
                  <Choice key={id} selected={entry.reason === id} onClick={() => onSave(index, { reason: id })}>
                    {label}
                  </Choice>
                ))}
              </div>
            </div>
          )}
          <PrimaryButton
            onClick={() => {
              onMove();
              if (isLast) {
                onDone();
                return;
              }
              setText('');
              setPosition(position + 1);
            }}
          >
            {isLast ? 'Xem transcript' : 'Câu tiếp'}
          </PrimaryButton>
        </div>
      )}
    </Panel>
  );
}

function Transcript({
  session,
  record,
  time,
  rateChoices,
  controls,
  onPlay,
  onStop,
  onNext,
}: {
  session: DevSession;
  record: SessionRecord;
  time: number | null;
  rateChoices: React.ReactNode;
  controls: React.ReactNode;
  onPlay: (line: ClipLine, loop: boolean) => void;
  onStop: () => void;
  onNext: () => void;
}) {
  const { clip } = session;
  const [loop, setLoop] = useState(false);
  const percent = getDictationPercent(record);
  const reasons = Object.values(record.dictation).map((entry) => entry.reason);
  const reduced = reasons.filter((reason) => reason === 'reduced-sound').length;
  const activeIndex = time === null ? -1 : clip.lines.findLastIndex((line) => time >= line.start);

  return (
    <Panel className="space-y-5">
      <p className="text-sm leading-relaxed text-slate-300">
        {percent !== null && `Bạn chép đúng ${percent}% số từ. `}
        Bấm vào từng câu để nghe lại, nhất là câu bạn hụt. Bôi đen một từ để tra nghĩa.
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {controls}
        {rateChoices}
        <Choice
          selected={loop}
          onClick={() => {
            onStop();
            setLoop(!loop);
          }}
        >
          <span className="inline-flex items-center gap-2">
            <Repeat className="h-4 w-4" /> Lặp câu
          </span>
        </Choice>
      </div>

      <ol className="space-y-1">
        {clip.lines.map((line, index) => {
          const entry = record.dictation[index];
          const missed = entry ? entry.total - entry.correct : 0;
          return (
            <li key={line.start} className="flex items-start gap-2">
              <button
                type="button"
                aria-label={`Nghe câu ${index + 1}`}
                onClick={() => onPlay(line, loop)}
                className="mt-1 shrink-0 rounded-lg p-2.5 text-indigo-400 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-500"
              >
                <Play className="h-4 w-4" />
              </button>
              <div
                className={`flex-1 rounded-lg px-3 py-2 ${activeIndex === index ? 'bg-indigo-500/15' : ''}`}
              >
                <p className="text-base leading-relaxed text-slate-100" lang="en">
                  {line.text}
                </p>
                {(missed > 0 || line.unclear) && (
                  <p className="text-sm text-slate-400">
                    {missed > 0 && `Bạn hụt ${missed} từ ở câu này. `}
                    {line.unclear && 'Người nói nuốt tiếng ở câu này, chữ có thể chưa khớp hẳn.'}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <dl className="grid gap-x-6 gap-y-2 border-t border-slate-800 pt-4 text-sm sm:grid-cols-2">
        {clip.glossary.map(({ term, meaningVi }) => (
          <div key={term}>
            <dt className="inline font-semibold text-slate-200" lang="en">
              {term}
            </dt>
            <dd className="inline text-slate-400">: {meaningVi}</dd>
          </div>
        ))}
      </dl>

      {reduced > 0 && (
        <p className="text-sm leading-relaxed text-slate-300">
          Bạn hụt {reduced} câu vì âm bị nuốt. Phần{' '}
          <Link href="/pronunciation" className="font-semibold text-indigo-400 underline">
            Phát âm
          </Link>{' '}
          có bài về nối âm và nuốt âm.
        </p>
      )}

      <PrimaryButton onClick={onNext}>Nghe lại không có chữ</PrimaryButton>

      <p className="text-sm leading-relaxed text-slate-500">
        Nguồn:{' '}
        <a href={clip.episodeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
          {clip.show}, Changelog Media <ExternalLink className="h-3 w-3" />
        </a>
        . Transcript theo giấy phép{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">
          CC BY-SA 4.0
        </a>
        , đã trích đoạn và chỉnh lại theo audio.
      </p>
    </Panel>
  );
}
