'use client';

import React, { useRef, useState } from 'react';
import type { DevEnglishProgress } from '@/types/dev-english';
import { useDevEnglishProgress } from '@/hooks/useDevEnglishProgress';
import { isProgressEmpty, parseBackup } from '@/lib/dev-english/progress';
import { Panel, PrimaryButton, SecondaryButton, Verdict } from './ui';

function describe({ cards, sessions, notes, updatedAt }: DevEnglishProgress): string {
  const done = Object.values(sessions).filter((record) => record.status === 'done').length;
  const saved = new Date(updatedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  return `${Object.keys(cards).length} cụm đã học, ${done} buổi đã xong, ${Object.keys(notes).length} ghi chú từ video, lưu lúc ${saved}`;
}

/** Local date, so a file saved late in the evening is not named after the day before. */
function getFileName(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `dev-english-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

function download(progress: DevEnglishProgress) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(progress)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = getFileName(new Date());
  link.click();
  // Some browsers start the download after this handler has returned.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Progress lives in this browser only, so a file is the way to keep it safe or move it to another device. */
export function Backup() {
  const { progress, update } = useDevEnglishProgress();
  const inputRef = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<DevEnglishProgress | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const isEmpty = isProgressEmpty(progress);

  const read = async (file: File) => {
    setMessage(null);
    const backup = parseBackup(await file.text().catch(() => ''));
    setFound(backup);
    if (!backup) setMessage({ ok: false, text: 'File này không có tiến độ Dev English. Tiến độ trên máy vẫn giữ nguyên.' });
  };

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-slate-100">Sao lưu tiến độ</h2>
      <p className="text-sm leading-relaxed text-slate-400">
        Tiến độ chỉ nằm trong trình duyệt này. Xóa dữ liệu web hoặc đổi máy là mất, nên thỉnh thoảng hãy tải một file về.
      </p>
      <div className="flex flex-wrap gap-3">
        <SecondaryButton disabled={isEmpty} onClick={() => download(progress)}>
          Tải file sao lưu
        </SecondaryButton>
        <SecondaryButton onClick={() => inputRef.current?.click()}>Khôi phục từ file</SecondaryButton>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Chọn file sao lưu"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Picking the same file again must fire a change too.
            event.target.value = '';
            if (file) void read(file);
          }}
        />
      </div>
      {found && (
        <Panel className="space-y-4">
          <div className="space-y-1 text-base leading-relaxed text-slate-200">
            <p>Trong file: {describe(found)}.</p>
            <p>Trên máy này: {isEmpty ? 'chưa có gì' : describe(progress)}.</p>
          </div>
          {!isEmpty && (
            <p className="text-sm text-slate-400">Khôi phục sẽ thay toàn bộ tiến độ trên máy này và không hoàn tác được.</p>
          )}
          <div className="flex flex-wrap gap-3">
            <PrimaryButton
              onClick={() => {
                update(() => found);
                setFound(null);
                setMessage({ ok: true, text: 'Đã khôi phục tiến độ từ file.' });
              }}
            >
              Thay bằng tiến độ trong file
            </PrimaryButton>
            <SecondaryButton onClick={() => setFound(null)}>Hủy</SecondaryButton>
          </div>
        </Panel>
      )}
      {message && <Verdict ok={message.ok}>{message.text}</Verdict>}
    </section>
  );
}
