'use client';

import React, { useMemo, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import type { Understood, VideoLine, VideoPartRecord, VideoRecord } from '@/types/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { checkGap, getGapHint, type GapCheck } from '@/lib/dev-english/gaps';
import { splitGaps } from '@/lib/dev-english/text';
import { updateVideo } from '@/lib/dev-english/video/notes';
import { buildGapLines } from '@/lib/dev-english/video/practice';
import { getWordsPerMinute, splitParts, type VideoPart } from '@/lib/dev-english/video/transcript';
import { formatTime } from '@/lib/dev-english/video/youtube';
import { BlankSentence } from '../BlankSentence';
import { CheckedLine, WordNotes } from '../ListeningStep';
import { Choice, KeyHints, Panel, PrimaryButton, SecondaryButton, StepTitle, Verdict, keepFocus } from '../ui';
import { useShortcuts } from '../useShortcuts';
import { LineStudy } from './LineStudy';
import type { VideoPlayer } from './useVideoPlayer';

interface Props {
  player: VideoPlayer;
  videoId: string;
  videoTitle: string;
  lines: VideoLine[];
  record: VideoRecord | undefined;
}

const UNDERSTOOD: { id: Understood; label: string }[] = [
  { id: 'most', label: 'Gần hết' },
  { id: 'half', label: 'Khoảng một nửa' },
  { id: 'little', label: 'Rất ít' },
];
const getLabel = (id: Understood) => UNDERSTOOD.find((entry) => entry.id === id)?.label.toLowerCase();

const STEPS = ['Nghe không chữ', 'Điền từ', 'Xem chữ', 'Nghe lại'];

/** The four listening steps of the lessons, on a minute of any video. */
export function PartPractice({ player, videoId, videoTitle, lines, record }: Props) {
  const parts = useMemo(() => splitParts(lines), [lines]);
  const [open, setOpen] = useState<number | null>(null);
  const { update } = useDevEnglishProgress();

  if (open !== null) {
    return (
      <Part
        key={open}
        player={player}
        videoId={videoId}
        videoTitle={videoTitle}
        lines={lines}
        part={parts[open]}
        title={`Đoạn ${open + 1}/${parts.length}`}
        record={record?.parts[open]}
        onSave={(change) =>
          update((current) =>
            updateVideo(current, videoId, ({ parts: saved }) => ({ parts: { ...saved, [open]: { ...saved[open], ...change } } }))
          )
        }
        onClose={() => {
          player.pause();
          setOpen(null);
        }}
        onNext={open + 1 < parts.length ? () => setOpen(open + 1) : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-base leading-relaxed text-slate-300">
        Mỗi đoạn khoảng một phút, đi qua 4 bước: nghe không chữ, điền từ bị đọc lướt, xem chữ, rồi nghe lại. Làm kỹ một, hai
        đoạn mỗi ngày.
      </p>
      <ol className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        {parts.map((part, at) => {
          const saved = record?.parts[at];
          const slice = lines.slice(part.from, part.to);
          const speed = getWordsPerMinute(slice);
          return (
            <li key={at}>
              <button
                type="button"
                onClick={() => setOpen(at)}
                className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-slate-800/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    saved?.after ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {saved?.after ? <Check className="h-4 w-4" aria-label="Đã xong" /> : at + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-semibold text-slate-100">
                    {formatTime(slice[0].start)} – {formatTime(slice[slice.length - 1].end)}
                  </span>
                  <span className="block text-sm text-slate-400">{describe(saved, speed)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function describe(record: VideoPartRecord | undefined, speed: number): string {
  if (record?.after) {
    const gaps = record.gaps ? `, nghe đúng ${record.heard ?? 0}/${record.gaps} chỗ trống` : '';
    return `Hiểu ${record.before ? `${getLabel(record.before)} → ` : ''}${getLabel(record.after)}${gaps}`;
  }
  const level = speed >= 190 ? 'nhanh' : speed >= 160 ? 'tốc độ thường gặp' : 'chậm';
  return `${speed} từ/phút, ${level}${record?.before ? ', đang làm dở' : ''}`;
}

interface PartProps extends Omit<Props, 'record'> {
  part: VideoPart;
  title: string;
  record: VideoPartRecord | undefined;
  onSave: (change: VideoPartRecord) => void;
  onClose: () => void;
  onNext?: () => void;
}

function Part({ player, videoId, videoTitle, lines, part, title, record, onSave, onClose, onNext }: PartProps) {
  const [step, setStep] = useState(0);
  const slice = useMemo(() => lines.slice(part.from, part.to), [lines, part]);
  const gapLines = useMemo(() => buildGapLines(lines, part.from, part.to), [lines, part]);
  const playAll = () => player.playRange(slice[0].start, slice[slice.length - 1].end);
  const goTo = (next: number) => {
    player.pause();
    setStep(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-100">{title}</h2>
        <button type="button" onClick={onClose} className="py-1 text-sm font-medium text-indigo-400 underline">
          Danh sách đoạn
        </button>
      </div>
      <nav aria-label="Các bước" className="flex flex-wrap gap-2">
        {STEPS.map((label, at) => (
          <Choice key={label} selected={at === step} onClick={() => goTo(at)}>
            {at + 1}. {label}
          </Choice>
        ))}
      </nav>

      {step === 0 && (
        <Listen
          key="before"
          title="Nghe không nhìn chữ"
          note="Nghe cả đoạn 1–2 lần, chỉ cần nắm ý chính. Nếu video tự hiện phụ đề, tắt bằng nút CC trên trình phát."
          player={player}
          playAll={playAll}
          value={record?.before}
          onRate={(before) => onSave({ before })}
          nextLabel={gapLines.length ? 'Sang điền từ' : 'Xem chữ'}
          onNext={() => goTo(gapLines.length ? 1 : 2)}
        />
      )}
      {step === 1 && (
        <Gaps
          player={player}
          lines={lines}
          gapLines={gapLines}
          onFinish={(heard, gaps) => {
            onSave({ heard, gaps });
            goTo(2);
          }}
        />
      )}
      {step === 2 && (
        <div className="space-y-4">
          <StepTitle title="Xem chữ và lặp lại" note="Chạm vào câu bạn nghe hụt để nghe lại. Lưu 1–3 cụm đáng dùng, và nhại lại một, hai câu." />
          <LineStudy player={player} videoId={videoId} videoTitle={videoTitle} lines={slice} />
          <PrimaryButton onClick={() => goTo(3)}>Nghe lại cả đoạn</PrimaryButton>
        </div>
      )}
      {step === 3 && (
        <Listen
          key="after"
          title="Nghe lại, không nhìn chữ"
          note={record?.before ? `Lần đầu bạn hiểu ${getLabel(record.before)}. Lần này thì sao?` : 'Lần này bạn hiểu bao nhiêu?'}
          player={player}
          playAll={playAll}
          value={record?.after}
          onRate={(after) => onSave({ after })}
          nextLabel={onNext ? 'Đoạn tiếp theo' : 'Xong'}
          onNext={() => {
            player.pause();
            (onNext ?? onClose)();
          }}
        />
      )}
    </div>
  );
}

function Listen({
  title,
  note,
  player,
  playAll,
  value,
  onRate,
  nextLabel,
  onNext,
}: {
  title: string;
  note: string;
  player: VideoPlayer;
  playAll: () => void;
  value: Understood | undefined;
  onRate: (value: Understood) => void;
  nextLabel: string;
  onNext: () => void;
}) {
  useShortcuts({
    listen: () => (player.playing ? player.pause() : playAll()),
    next: value !== undefined && onNext,
    ...Object.fromEntries(UNDERSTOOD.map(({ id }, at) => [String(at + 1), () => onRate(id)])),
  });
  return (
    <Panel className="space-y-5">
      <StepTitle title={title} note={note} />
      <SecondaryButton disabled={!player.ready} onClick={() => (player.playing ? player.pause() : playAll())}>
        <Volume2 className="h-4 w-4" /> {player.playing ? 'Dừng' : 'Nghe cả đoạn'}
      </SecondaryButton>
      <div className="space-y-2">
        <p className="text-sm text-slate-300">Bạn hiểu được bao nhiêu?</p>
        <div className="flex flex-wrap gap-2">
          {UNDERSTOOD.map(({ id, label }, at) => (
            <Choice key={id} selected={value === id} shortcut={String(at + 1)} onClick={() => onRate(id)}>
              {label}
            </Choice>
          ))}
        </div>
      </div>
      <PrimaryButton disabled={!value} onClick={onNext}>{nextLabel}</PrimaryButton>
      <KeyHints hints={[['Ctrl / Space', 'nghe, dừng'], ['1–3', 'chọn mức hiểu'], ['Enter', 'bước tiếp']]} />
    </Panel>
  );
}

function Gaps({
  player,
  lines,
  gapLines,
  onFinish,
}: {
  player: VideoPlayer;
  lines: VideoLine[];
  gapLines: { index: number; text: string }[];
  onFinish: (heard: number, total: number) => void;
}) {
  const [at, setAt] = useState(0);
  const [score, setScore] = useState({ heard: 0, total: 0 });
  const current = gapLines[at];
  if (!current) {
    return (
      <Panel className="space-y-4">
        <p className="text-base text-slate-200">Đoạn này không có chỗ nào hợp để điền từ.</p>
        <PrimaryButton onClick={() => onFinish(0, 0)}>Xem chữ</PrimaryButton>
      </Panel>
    );
  }
  const line = lines[current.index];
  return (
    <Panel className="space-y-5">
      <StepTitle title={`Điền từ còn thiếu, câu ${at + 1}/${gapLines.length}`} note="Chỗ trống rơi vào những từ hay bị đọc lướt." />
      <GapLine
        key={at}
        text={current.text}
        isLast={at === gapLines.length - 1}
        onListen={() => player.playRange(line.start, line.end)}
        onDone={(result) => {
          const next = {
            heard: score.heard + Number(result === 'heard'),
            total: score.total + Number(result !== 'skipped'),
          };
          setScore(next);
          if (at + 1 < gapLines.length) setAt(at + 1);
          else onFinish(next.heard, next.total);
        }}
      />
    </Panel>
  );
}

function GapLine({
  text,
  isLast,
  onListen,
  onDone,
}: {
  text: string;
  isLast: boolean;
  onListen: () => void;
  onDone: (result: 'heard' | 'missed' | 'skipped') => void;
}) {
  const { parts, gaps } = splitGaps(text);
  const [values, setValues] = useState(() => gaps.map(() => ''));
  const [firstTry, setFirstTry] = useState<{ checks: GapCheck[]; values: string[] } | null>(null);
  const [checked, setChecked] = useState<GapCheck[] | null>(null);
  const checks = gaps.map((gap, k) => checkGap(gap, values[k]));
  const allRight = checked?.every(({ ok }) => ok) ?? false;
  const next = () => onDone(allRight ? 'heard' : 'missed');

  // Until the answer is checked, Enter belongs to the form.
  useShortcuts({ listen: onListen, next: checked !== null && next });

  return (
    <div className="space-y-4">
      <SecondaryButton {...keepFocus} onClick={onListen}>
        <Volume2 className="h-4 w-4" /> Nghe câu này
      </SecondaryButton>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (checks.every(({ ok }) => ok) || firstTry) setChecked(checks);
          else {
            setFirstTry({ checks, values });
            onListen();
          }
        }}
      >
        <BlankSentence
          parts={parts}
          values={values}
          onChange={setValues}
          results={checked?.map(({ ok }) => ok) ?? null}
          widths={gaps.map((gap) => Math.max(9, gap.length + 5))}
          autoFocus
        />
        {!checked && (
          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" disabled={values.some((value) => !value.trim()) || firstTry?.values === values}>
              Kiểm tra
            </PrimaryButton>
            <SecondaryButton onClick={() => setChecked(checks)}>Xem đáp án</SecondaryButton>
          </div>
        )}
        {!checked && firstTry && <p role="status" className="text-sm text-slate-300">{getGapHint(firstTry.checks)} Nghe lại rồi sửa.</p>}
      </form>
      {checked && (
        <>
          <Verdict ok={allRight}>
            <p className="text-lg leading-relaxed" lang="en">
              <CheckedLine parts={parts} gaps={gaps} checks={checked} />
            </p>
            <WordNotes checks={checked} />
          </Verdict>
          <div className="flex flex-wrap items-center gap-3">
            <PrimaryButton onClick={next}>{isLast ? 'Xem chữ' : 'Câu tiếp'}</PrimaryButton>
            {!allRight && (
              <SecondaryButton onClick={() => onDone('skipped')}>Phụ đề sai, không tính câu này</SecondaryButton>
            )}
          </div>
        </>
      )}
      <KeyHints hints={[['Ctrl', 'nghe câu'], ['Enter', checked ? 'câu tiếp' : 'kiểm tra']]} />
    </div>
  );
}
