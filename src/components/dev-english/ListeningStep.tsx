'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Languages, Loader2, Play, Repeat, Square } from 'lucide-react';
import type {
  DevSession,
  GapAnswer,
  GistQuestion,
  ListeningResult,
  ListeningSource,
  MissReason,
  SessionRecord,
} from '@/types/dev-english';
import { sameWords, splitGaps } from '@/lib/dev-english/text';
import { BlankSentence } from './BlankSentence';
import { useClipPlayer, type LinePlayer } from './useClipPlayer';
import { useDialoguePlayer } from './useDialoguePlayer';
import { Choice, Panel, PrimaryButton, SecondaryButton, StepTitle, Verdict } from './ui';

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

/** A second chance after a miss, never the starting point: real colleagues talk faster than these voices do at 1x. */
const SLOW_RATE = 0.8;

/** Time to take a line in. Longer pauses help beginners more than slower speech does. */
const THINKING_PAUSE_MS = 1000;

const RATINGS = [
  { id: 'most', label: 'Gần hết' },
  { id: 'half', label: 'Khoảng một nửa' },
  { id: 'little', label: 'Vẫn còn khó' },
] as const;

type Stage = 'first' | 'gaps' | 'transcript' | 'again';

const STAGES: { id: Stage; label: string }[] = [
  { id: 'first', label: 'Nghe ý chính' },
  { id: 'gaps', label: 'Điền từ' },
  { id: 'transcript', label: 'Xem lại' },
  { id: 'again', label: 'Nghe lại' },
];

const NOT_STARTED: ListeningResult = { gaps: {} };

interface Line {
  /** Words to type are wrapped in [[ ]]. */
  text: string;
  speaker?: string;
  vi?: string;
  unclear?: boolean;
}

type SaveResult = (change: (result: ListeningResult) => Partial<ListeningResult>) => void;

/** An easy conversation first. The real podcast on the same topic is an optional challenge after it. */
export function ListeningStep({ session, record, onChange, onDone }: Props) {
  const [source, setSource] = useState<ListeningSource>('dialogue');
  const shared = {
    session,
    result: record.listening[source] ?? NOT_STARTED,
    onSave: ((change) =>
      onChange((current) => {
        const saved = current.listening[source] ?? NOT_STARTED;
        return { listening: { ...current.listening, [source]: { ...saved, ...change(saved) } } };
      })) as SaveResult,
    onDone,
  };
  if (source === 'podcast') return <PodcastListening {...shared} onBack={() => setSource('dialogue')} />;
  return <DialogueListening {...shared} onTryPodcast={() => setSource('podcast')} />;
}

interface SourceProps {
  session: DevSession;
  result: ListeningResult;
  onSave: SaveResult;
  onDone: () => void;
}

function DialogueListening({ session, result, onSave, onDone, onTryPodcast }: SourceProps & { onTryPodcast: () => void }) {
  const { dialogue } = session;
  const { speakers } = dialogue;
  const spoken = useMemo(
    () => ({
      speakers: dialogue.speakers,
      lines: dialogue.lines.map(({ speaker, text }) => ({ speaker, text: splitGaps(text).full })),
    }),
    [dialogue]
  );
  const player = useDialoguePlayer(spoken);

  return (
    <Exercise
      title={dialogue.titleVi}
      note={`Hội thoại ngắn giữa ${speakers[0].name} và ${speakers[1].name}, giọng đọc rõ. Nghe ở 1x trước, hụt chỗ nào mới nghe chậm lại.`}
      lines={dialogue.lines.map(({ speaker, ...line }) => ({ ...line, speaker: speakers[speaker].name }))}
      gist={dialogue.gist}
      player={player}
      result={result}
      onSave={onSave}
      error="Không tải được giọng đọc. Kiểm tra mạng rồi bấm nghe lại."
      next={
        <>
          {result.relisten === 'most' && (
            <SecondaryButton
              onClick={() => {
                player.stop();
                onTryPodcast();
              }}
            >
              Thử podcast thật (khó, không bắt buộc)
            </SecondaryButton>
          )}
          <PrimaryButton
            disabled={!result.relisten}
            onClick={() => {
              player.stop();
              onDone();
            }}
          >
            Sang từ vựng
          </PrimaryButton>
        </>
      }
    />
  );
}

function PodcastListening({ session, result, onSave, onDone, onBack }: SourceProps & { onBack: () => void }) {
  const { clip } = session;
  const player = useClipPlayer(clip);
  const leave = (go: () => void) => () => {
    player.stop();
    go();
  };
  return (
    <Exercise
      title={clip.titleVi}
      note={`Thử thách thêm: ${clip.speaker} nói trong ${clip.show}, khoảng ${clip.wordsPerMinute} từ/phút. Nghe ra một phần cũng là tốt.`}
      lines={clip.lines}
      gist={clip.gist}
      player={player}
      result={result}
      onSave={onSave}
      error={
        <>
          Không tải được audio. Kiểm tra mạng rồi bấm nghe lại, hoặc{' '}
          <a className="font-semibold underline" href={clip.episodeUrl} target="_blank" rel="noreferrer">
            mở tập gốc
          </a>
          .
        </>
      }
      transcriptNotes={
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
      }
      footer={
        <p className="text-sm leading-relaxed text-slate-500">
          Nguồn:{' '}
          <a href={clip.episodeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
            {clip.show}, Changelog Media <ExternalLink className="h-3 w-3" />
          </a>
          . Transcript theo giấy phép{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">
            CC BY-SA 4.0
          </a>
          , đã trích đoạn và chỉnh lại theo audio.{' '}
          <button type="button" className="underline" onClick={leave(onBack)}>
            Quay lại hội thoại
          </button>
        </p>
      }
      next={<PrimaryButton onClick={leave(onDone)}>Sang từ vựng</PrimaryButton>}
    />
  );
}

interface ExerciseProps {
  title: string;
  note: string;
  lines: Line[];
  gist: GistQuestion;
  player: LinePlayer;
  result: ListeningResult;
  onSave: SaveResult;
  error: React.ReactNode;
  transcriptNotes?: React.ReactNode;
  footer?: React.ReactNode;
  /** Buttons that leave the exercise, shown in the last stage. */
  next: React.ReactNode;
}

function Exercise({ title, note, lines, gist, player, result, onSave, error, transcriptNotes, footer, next }: ExerciseProps) {
  const targets = lines.flatMap((line, index) => (splitGaps(line.text).gaps.length > 0 ? [index] : []));
  const firstOpen = targets.findIndex((index) => !result.gaps[index]);
  const [stage, setStage] = useState<Stage>(() => {
    if (result.relisten) return 'again';
    if (firstOpen === -1) return 'transcript';
    return result.gist === undefined ? 'first' : 'gaps';
  });
  const [rate, setRate] = useState(1);
  const busy = player.status === 'loading' || player.status === 'playing';

  const goTo = (target: Stage) => {
    player.stop();
    setStage(target);
  };

  const rateChoices = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-slate-400">Tốc độ</span>
      {RATES.map((value) => (
        <Choice
          key={value}
          selected={rate === value}
          onClick={() => {
            player.stop();
            setRate(value);
          }}
        >
          {value}x
        </Choice>
      ))}
    </div>
  );

  const playButton = (label: string, onPlay: () => void) => (
    <PrimaryButton onClick={() => (busy ? player.stop() : onPlay())}>
      {player.status === 'loading' ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : busy ? (
        <Square className="h-4 w-4" />
      ) : (
        <Play className="h-4 w-4" />
      )}
      {player.status === 'loading' ? 'Đang tải' : busy ? 'Dừng' : label}
    </PrimaryButton>
  );
  const playAll = playButton('Nghe cả đoạn', () => player.playAll({ rate, pauseMs: THINKING_PAUSE_MS }));

  return (
    <div className="space-y-5">
      <StepTitle title={title} note={note} />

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

      {player.status === 'error' && <Verdict ok={false}>{error}</Verdict>}

      {stage === 'first' && (
        <Gist
          gist={gist}
          answer={result.gist}
          controls={
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {playAll}
              {rateChoices}
            </div>
          }
          onPlaySlow={() => player.playAll({ rate: SLOW_RATE, pauseMs: THINKING_PAUSE_MS })}
          onAnswer={(answer, retried) => onSave(() => ({ gist: answer, gistSlow: retried || rate < 1 }))}
          onNext={() => goTo('gaps')}
        />
      )}

      {stage === 'gaps' && (
        <Gaps
          lines={lines}
          targets={targets}
          initial={Math.max(0, firstOpen)}
          saved={result.gaps}
          rate={rate}
          rateChoices={rateChoices}
          onPlaySlow={(index) => player.playLine(index, { rate: SLOW_RATE })}
          playLine={(index) => playButton('Nghe câu này', () => player.playLine(index, { rate }))}
          onSave={(index, answer) =>
            onSave((current) => ({ gaps: { ...current.gaps, [index]: { ...current.gaps[index], ...answer } } }))
          }
          onMove={player.stop}
          onDone={() => goTo('transcript')}
        />
      )}

      {stage === 'transcript' && (
        <Transcript
          lines={lines}
          result={result}
          player={player}
          rate={rate}
          controls={playAll}
          rateChoices={rateChoices}
          notes={transcriptNotes}
          onNext={() => goTo('again')}
        />
      )}

      {stage === 'again' && (
        <Panel className="space-y-5">
          <p className="text-sm leading-relaxed text-slate-300">
            Nghe lại cả đoạn ở tốc độ thường, không nhìn chữ. Lần này bạn hiểu được bao nhiêu?
          </p>
          {playButton('Nghe cả đoạn', () => player.playAll())}
          <div className="flex flex-wrap gap-2">
            {RATINGS.map(({ id, label }) => (
              <Choice key={id} selected={result.relisten === id} onClick={() => onSave(() => ({ relisten: id }))}>
                {label}
              </Choice>
            ))}
          </div>
          {result.relisten && result.relisten !== 'most' && (
            <p className="text-sm leading-relaxed text-slate-400">
              Không sao. Mở lại chữ và lặp từng câu còn khó, chậm trước rồi 1x. Ngày mai nghe lại đoạn này sẽ thấy dễ hơn.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <SecondaryButton onClick={() => goTo('transcript')}>Xem lại chữ</SecondaryButton>
            {next}
          </div>
        </Panel>
      )}

      {footer}
    </div>
  );
}

function Gist({
  gist,
  answer,
  controls,
  onPlaySlow,
  onAnswer,
  onNext,
}: {
  gist: GistQuestion;
  answer: number | undefined;
  controls: React.ReactNode;
  onPlaySlow: () => void;
  onAnswer: (answer: number, retried: boolean) => void;
  onNext: () => void;
}) {
  /** The first wrong choice, or -1 for "could not tell". */
  const [missed, setMissed] = useState<number | null>(null);
  const choose = (choice: number) => {
    if (choice === gist.answer || missed !== null) onAnswer(choice, missed !== null);
    else setMissed(choice);
  };

  return (
    <Panel className="space-y-5">
      <p className="text-sm leading-relaxed text-slate-300">
        Nghe một hoặc hai lần. Chưa cần hiểu hết, chỉ cần nắm chuyện gì đã xảy ra.
      </p>
      {controls}
      <div className="space-y-2">
        <p className="text-base font-medium text-slate-200">Chuyện gì đã xảy ra?</p>
        {answer === undefined ? (
          <div className="flex flex-col items-stretch gap-2">
            {gist.options.map((option, index) => (
              <Choice key={option} selected={false} disabled={missed === index} onClick={() => choose(index)}>
                {option}
              </Choice>
            ))}
            <Choice selected={false} onClick={() => choose(-1)}>
              {missed === null ? 'Chưa nghe ra' : 'Xem đáp án'}
            </Choice>
            {missed !== null && (
              <SlowHint onPlaySlow={onPlaySlow}>
                {missed === -1 ? 'Không sao.' : 'Chưa đúng.'} Nghe chậm lại rồi chọn lần nữa.
              </SlowHint>
            )}
          </div>
        ) : (
          <Verdict ok={answer === gist.answer}>
            <p className="font-medium">{answer === gist.answer ? 'Đúng rồi.' : 'Chuyện đã xảy ra là:'}</p>
            <p className="mt-1">{gist.options[gist.answer]}</p>
          </Verdict>
        )}
      </div>
      {answer !== undefined && <PrimaryButton onClick={onNext}>Sang điền từ</PrimaryButton>}
    </Panel>
  );
}

function SlowHint({ onPlaySlow, children }: { onPlaySlow: () => void; children: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 pt-2">
      <p className="text-sm text-slate-300">{children}</p>
      <SecondaryButton onClick={onPlaySlow}>
        <Play className="h-4 w-4" /> Nghe ở {SLOW_RATE}x
      </SecondaryButton>
    </div>
  );
}

function Gaps({
  lines,
  targets,
  initial,
  saved,
  rate,
  rateChoices,
  onPlaySlow,
  playLine,
  onSave,
  onMove,
  onDone,
}: {
  lines: Line[];
  targets: number[];
  initial: number;
  saved: ListeningResult['gaps'];
  rate: number;
  rateChoices: React.ReactNode;
  onPlaySlow: (index: number) => void;
  playLine: (index: number) => React.ReactNode;
  onSave: (index: number, answer: Partial<GapAnswer>) => void;
  onMove: () => void;
  onDone: () => void;
}) {
  const [position, setPosition] = useState(initial);
  const index = targets[position];
  const isLast = position === targets.length - 1;
  return (
    <Panel className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-200">
          Câu {position + 1}/{targets.length}
        </p>
        {rateChoices}
      </div>
      {playLine(index)}
      <GapLine
        key={index}
        line={lines[index]}
        answer={saved[index]}
        slowed={rate < 1}
        onPlaySlow={() => onPlaySlow(index)}
        onSave={(answer) => onSave(index, answer)}
        nextLabel={isLast ? 'Xem cả đoạn' : 'Câu tiếp'}
        onNext={() => {
          onMove();
          if (isLast) onDone();
          else setPosition(position + 1);
        }}
      />
    </Panel>
  );
}

function GapLine({
  line,
  answer,
  slowed,
  onPlaySlow,
  onSave,
  nextLabel,
  onNext,
}: {
  line: Line;
  answer: GapAnswer | undefined;
  /** The learner has already chosen a slower speed. */
  slowed: boolean;
  onPlaySlow: () => void;
  onSave: (answer: Partial<GapAnswer>) => void;
  nextLabel: string;
  onNext: () => void;
}) {
  const { parts, gaps, full } = splitGaps(line.text);
  const [values, setValues] = useState(() => gaps.map((_, at) => answer?.typed[at] ?? ''));
  const [hinted, setHinted] = useState(false);
  const results = answer ? gaps.map((gap, at) => sameWords(gap, answer.typed[at] ?? '')) : null;
  const allRight = results?.every(Boolean) ?? false;

  /** Set only when the first try missed something. */
  const [firstTry, setFirstTry] = useState<{ correct: number; values: string[] } | null>(null);

  const correct = gaps.filter((gap, at) => sameWords(gap, values[at])).length;
  const save = () =>
    onSave({
      typed: values.map((value) => value.trim()),
      correct,
      total: gaps.length,
      slow: slowed || firstTry !== null,
    });

  return (
    <div className="space-y-4">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (correct === gaps.length || firstTry !== null) save();
          else setFirstTry({ correct, values });
        }}
      >
        {line.speaker && <p className="text-sm font-semibold text-slate-300">{line.speaker}</p>}
        <BlankSentence
          parts={parts}
          values={values}
          onChange={setValues}
          results={results}
          widths={gaps.map((gap) => Math.max(9, gap.length + 5))}
          hints={hinted ? gaps.map((gap) => gap.split(' ').map((word) => `${word[0]}…`).join(' ')) : undefined}
        />
        {!answer && (
          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" disabled={values.some((value) => !value.trim()) || firstTry?.values === values}>
              Kiểm tra
            </PrimaryButton>
            <SecondaryButton disabled={hinted} onClick={() => setHinted(true)}>
              Gợi ý chữ đầu
            </SecondaryButton>
            <SecondaryButton onClick={save}>Xem đáp án</SecondaryButton>
          </div>
        )}
        {!answer && firstTry !== null && (
          <SlowHint onPlaySlow={onPlaySlow}>
            {gaps.length > 1 ? `Đúng ${firstTry.correct}/${gaps.length} chỗ.` : 'Chưa đúng.'} Nghe chậm lại rồi sửa.
          </SlowHint>
        )}
      </form>

      {answer && (
        <>
          <Verdict ok={allRight}>
            <p className="text-lg leading-relaxed" lang="en">
              {full}
            </p>
            {line.vi && <p className="text-slate-400">{line.vi}</p>}
          </Verdict>
          {!allRight && (
            <div className="space-y-2">
              <p className="text-sm text-slate-300">Vì sao bạn hụt chỗ đó?</p>
              <div className="flex flex-wrap gap-2">
                {REASONS.map(({ id, label }) => (
                  <Choice key={id} selected={answer.reason === id} onClick={() => onSave({ reason: id })}>
                    {label}
                  </Choice>
                ))}
              </div>
            </div>
          )}
          <PrimaryButton onClick={onNext}>{nextLabel}</PrimaryButton>
        </>
      )}
    </div>
  );
}

function Transcript({
  lines,
  result,
  player,
  rate,
  controls,
  rateChoices,
  notes,
  onNext,
}: {
  lines: Line[];
  result: ListeningResult;
  player: LinePlayer;
  rate: number;
  controls: React.ReactNode;
  rateChoices: React.ReactNode;
  notes: React.ReactNode;
  onNext: () => void;
}) {
  const [loop, setLoop] = useState(false);
  const [translated, setTranslated] = useState(false);
  const answers = Object.values(result.gaps);
  const correct = answers.reduce((sum, answer) => sum + answer.correct, 0);
  const total = answers.reduce((sum, answer) => sum + answer.total, 0);
  const slow = answers.filter((answer) => answer.slow && answer.correct === answer.total).length;
  const reduced = answers.filter((answer) => answer.reason === 'reduced-sound').length;

  return (
    <Panel className="space-y-5">
      <p className="text-sm leading-relaxed text-slate-300">
        {total > 0 && `Bạn điền đúng ${correct}/${total} chỗ${slow > 0 ? `, có ${slow} câu phải nghe chậm mới ra` : ''}. `}
        Bấm vào từng câu để nghe lại, nhất là chỗ gạch chân. Bôi đen một từ để tra nghĩa.
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {controls}
        {rateChoices}
        <div className="flex flex-wrap gap-2">
          <Choice
            selected={loop}
            onClick={() => {
              player.stop();
              setLoop(!loop);
            }}
          >
            <span className="inline-flex items-center gap-2">
              <Repeat className="h-4 w-4" /> Lặp câu
            </span>
          </Choice>
          {lines.some((line) => line.vi) && (
            <Choice selected={translated} onClick={() => setTranslated(!translated)}>
              <span className="inline-flex items-center gap-2">
                <Languages className="h-4 w-4" /> Bản dịch
              </span>
            </Choice>
          )}
        </div>
      </div>

      <ol className="space-y-1">
        {lines.map((line, index) => {
          const { parts, gaps } = splitGaps(line.text);
          const typed = result.gaps[index]?.typed;
          return (
            <li key={index} className="flex items-start gap-2">
              <button
                type="button"
                aria-label={`Nghe câu ${index + 1}`}
                onClick={() => player.playLine(index, { rate, loop })}
                className="mt-1 shrink-0 rounded-lg p-2.5 text-indigo-400 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-500"
              >
                <Play className="h-4 w-4" />
              </button>
              <div className={`flex-1 rounded-lg px-3 py-2 ${player.activeLine === index ? 'bg-indigo-500/15' : ''}`}>
                <p className="text-base leading-relaxed text-slate-100" lang="en">
                  {line.speaker && <span className="font-semibold text-slate-400">{line.speaker}: </span>}
                  {parts.map((part, at) => (
                    <React.Fragment key={at}>
                      {part}
                      {gaps[at] !== undefined &&
                        (typed && !sameWords(gaps[at], typed[at] ?? '') ? (
                          <mark className="bg-transparent font-bold text-inherit underline decoration-rose-500 decoration-2 underline-offset-4">
                            {gaps[at]}
                          </mark>
                        ) : (
                          gaps[at]
                        ))}
                    </React.Fragment>
                  ))}
                </p>
                {translated && line.vi && <p className="text-sm text-slate-400">{line.vi}</p>}
                {line.unclear && (
                  <p className="text-sm text-slate-400">Người nói nuốt tiếng ở câu này, chữ có thể chưa khớp hẳn.</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {notes}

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
    </Panel>
  );
}
