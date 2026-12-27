'use client';

import React, { useRef } from 'react';
import { Headphones, Trash2, Video } from 'lucide-react';
import { Choice, SecondaryButton } from '../ui';
import type { AudioFileControls } from './useAudioFile';

interface Props {
  audio: AudioFileControls;
  /** Seconds, 0 while unknown. */
  duration: number;
  /** Where to get the sound file. Only in the app on the learner's computer, for saved videos. */
  downloadUrl: string | null;
  canListen: boolean;
  listening: boolean;
  onChange: (listening: boolean) => void;
}

/** YouTube stops its player when a phone is locked. A sound file played by the app itself goes on. */
export function ListenOnly({ audio, duration, downloadUrl, canListen, listening, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <section aria-label="Nghe khi tắt màn hình" className="space-y-3">
      {canListen && (
        <div className="flex flex-wrap items-center gap-2">
          <Choice selected={!listening} onClick={() => onChange(false)}>
            <Video aria-hidden="true" className="mr-1.5 inline h-4 w-4" />
            Xem video
          </Choice>
          <Choice selected={listening} onClick={() => onChange(true)}>
            <Headphones aria-hidden="true" className="mr-1.5 inline h-4 w-4" />
            Chỉ nghe
          </Choice>
          <span className="text-sm text-slate-400">Chỉ nghe thì khoá màn hình vẫn phát.</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {audio.url ? (
          <SecondaryButton
            onClick={() => {
              onChange(false);
              void audio.remove();
            }}
          >
            <Trash2 className="h-4 w-4" /> Xoá file âm thanh
          </SecondaryButton>
        ) : (
          !downloadUrl && (
            <>
              <SecondaryButton disabled={audio.busy} onClick={() => inputRef.current?.click()}>
                <Headphones className="h-4 w-4" /> {audio.busy ? 'Đang lưu…' : 'Thêm file âm thanh'}
              </SecondaryButton>
              <input
                ref={inputRef}
                type="file"
                accept="audio/*,video/mp4,.m4a,.mp3"
                aria-label="Chọn file âm thanh của video này"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  // Picking the same file again must fire a change too.
                  event.target.value = '';
                  if (file) void audio.add(file, duration).then((added) => added && onChange(true));
                }}
              />
            </>
          )
        )}
        {downloadUrl && (
          <a href={downloadUrl} download className="py-2 text-sm font-medium text-indigo-400 underline">
            Tải file âm thanh cho điện thoại
          </a>
        )}
      </div>
      {!audio.url && !downloadUrl && (
        <p className="text-sm leading-relaxed text-slate-400">
          Trên điện thoại, YouTube dừng khi khoá màn hình. Để nghe tiếp, thêm file âm thanh của video: mở video này trong app trên máy
          tính, bấm &quot;Tải về máy&quot;, rồi &quot;Tải file âm thanh cho điện thoại&quot; và chép file sang đây.
        </p>
      )}
      {audio.error && <p role="alert" className="text-sm text-rose-400">{audio.error}</p>}
    </section>
  );
}
