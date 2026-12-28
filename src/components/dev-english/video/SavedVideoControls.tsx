'use client';

import React, { useState } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { IconButton, SmallButton } from './controls';
import { formatSize, type VideoLibraryControls } from './useVideoLibrary';

/** Save a video on this machine, follow the download, or delete the file. Nothing where downloads are not possible. */
export function SavedVideoControls({ id, controls }: { id: string; controls: VideoLibraryControls }) {
  const { library, busyId, download, remove } = controls;
  const [confirming, setConfirming] = useState(false);
  if (!library?.enabled) return null;
  const busy = busyId === id;
  const saved = library.saved.find((video) => video.id === id);
  const running = library.downloads.find((video) => video.id === id);

  if (saved && confirming) {
    return (
      <div className="flex items-center gap-1.5">
        <SmallButton
          disabled={busy}
          onClick={() => {
            setConfirming(false);
            void remove(id);
          }}
        >
          Xoá file
        </SmallButton>
        <SmallButton onClick={() => setConfirming(false)}>Giữ lại</SmallButton>
      </div>
    );
  }
  if (saved) {
    return (
      <div className="flex items-center gap-1">
        <span className="text-xs tabular-nums text-slate-400">Đã tải, {formatSize(saved.bytes)}</span>
        <IconButton label="Xoá file đã tải" disabled={busy} onClick={() => setConfirming(true)}>
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }
  if (running?.status === 'running') {
    return (
      <div className="flex items-center gap-2">
        <progress className="h-1.5 w-16 accent-indigo-600" max={100} value={running.percent} aria-label="Tiến độ tải" />
        <span className="text-xs tabular-nums text-slate-300">{running.percent >= 99 ? 'Đang ghép…' : `${running.percent}%`}</span>
        <IconButton label="Dừng tải" disabled={busy} onClick={() => void remove(id)}>
          <X aria-hidden="true" className="h-4 w-4" />
        </IconButton>
      </div>
    );
  }
  if (!library.ready) {
    return (
      <p className="basis-full text-xs leading-relaxed text-slate-400">
        Để tải video, chạy một lần <code className="rounded bg-slate-800 px-1.5 py-0.5">npm run setup:videos</code> trong thư mục dự án,
        rồi mở lại trang này.
      </p>
    );
  }
  return (
    <>
      <IconButton label={busy ? 'Đang chuẩn bị tải' : running ? 'Tải lại' : 'Tải về máy'} disabled={busy} onClick={() => void download(id)}>
        <Download aria-hidden="true" className={`h-4 w-4 ${busy ? 'animate-pulse' : ''}`} />
      </IconButton>
      {running?.errorVi && <p role="alert" className="basis-full text-sm text-rose-400">{running.errorVi}</p>}
    </>
  );
}
