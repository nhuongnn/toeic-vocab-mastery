'use client';

import React, { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { SecondaryButton } from '../ui';
import { formatSize, type VideoLibraryControls } from './useVideoLibrary';

/** Save a video on this machine, follow the download, or delete the file. */
export function SavedVideoControls({ id, controls }: { id: string; controls: VideoLibraryControls }) {
  const { library, busyId, download, remove } = controls;
  const [confirming, setConfirming] = useState(false);
  if (!library) return null;
  if (!library.enabled) {
    return <p className="text-sm text-slate-400">Muốn tải về xem offline, mở app chạy trên máy của bạn (npm run dev).</p>;
  }
  const busy = busyId === id;
  const saved = library.saved.find((video) => video.id === id);
  const running = library.downloads.find((video) => video.id === id);

  if (saved) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-slate-400">Đã lưu trên máy, {formatSize(saved.bytes)}</p>
        {confirming ? (
          <>
            <SecondaryButton
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                void remove(id);
              }}
            >
              Xoá file này
            </SecondaryButton>
            <SecondaryButton onClick={() => setConfirming(false)}>Giữ lại</SecondaryButton>
          </>
        ) : (
          <SecondaryButton disabled={busy} onClick={() => setConfirming(true)}>
            <Trash2 className="h-4 w-4" /> Xoá
          </SecondaryButton>
        )}
      </div>
    );
  }
  if (running?.status === 'running') {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <progress className="h-2 w-40 accent-indigo-600" max={100} value={running.percent} aria-label="Tiến độ tải" />
        <span className="text-sm tabular-nums text-slate-300">
          {running.percent >= 99 ? 'Đang ghép file…' : `Đang tải ${running.percent}%`}
        </span>
        <SecondaryButton disabled={busy} onClick={() => void remove(id)}>Dừng tải</SecondaryButton>
      </div>
    );
  }
  if (!library.ready) {
    return (
      <p className="text-sm leading-relaxed text-slate-400">
        Để tải video, chạy một lần lệnh <code className="rounded bg-slate-800 px-1.5 py-0.5">npm run setup:videos</code> trong thư mục
        dự án, rồi mở lại trang này.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {running?.errorVi && <p role="alert" className="text-sm text-rose-400">{running.errorVi}</p>}
      <SecondaryButton disabled={busy} onClick={() => void download(id)}>
        <Download className="h-4 w-4" /> {busy ? 'Đang chuẩn bị…' : running ? 'Tải lại' : 'Tải về máy'}
      </SecondaryButton>
    </div>
  );
}
