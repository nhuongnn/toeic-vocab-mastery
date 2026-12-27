'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Volume2 } from 'lucide-react';
import type { VideoLine } from '@/types/dev-english';
import { SecondaryButton } from '../ui';
import type { VideoPlayer } from './useVideoPlayer';

/** Long enough for any sentence, in case the learner forgets to stop. */
const MAX_RECORDING_MS = 30_000;

/** Say the sentence after the speaker, then hear both one after the other. The recording never leaves the page. */
export function Shadowing({ player, line }: { player: VideoPlayer; line: VideoLine }) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const aliveRef = useRef(true);
  const [recording, setRecording] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      audioRef.current?.pause();
      setRecording(false);
    };
  }, []);
  useEffect(() => {
    if (url) return () => URL.revokeObjectURL(url);
  }, [url]);

  const record = async () => {
    setError(null);
    player.pause();
    audioRef.current?.pause();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (!aliveRef.current) return release();
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const timer = setTimeout(() => recorder.state === 'recording' && recorder.stop(), MAX_RECORDING_MS);
      recorder.ondataavailable = ({ data }) => chunks.push(data);
      recorder.onstop = () => {
        clearTimeout(timer);
        release();
        if (!aliveRef.current) return;
        setRecording(false);
        setUrl(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      const denied = err instanceof DOMException && err.name === 'NotAllowedError';
      setError(denied ? 'Trình duyệt chưa cho dùng micro. Hãy bật quyền micro cho trang này.' : 'Không mở được micro.');
    }
  };

  const playMine = () => {
    if (!url) return;
    audioRef.current?.pause();
    audioRef.current = new Audio(url);
    audioRef.current.play().catch(() => setError('Không phát được bản ghi.'));
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-950 p-4">
      <p className="text-sm leading-relaxed text-slate-400">
        Nghe câu gốc 1–2 lần, nói theo cả nhịp và chỗ nối âm, rồi so hai bản. Bản ghi chỉ nằm trên trang này.
      </p>
      <div className="flex flex-wrap gap-3">
        <SecondaryButton disabled={recording} onClick={() => player.playRange(line.start, line.end)}>
          <Volume2 className="h-4 w-4" /> Câu gốc
        </SecondaryButton>
        {recording ? (
          <SecondaryButton onClick={() => recorderRef.current?.stop()}>
            <Square className="h-4 w-4 text-rose-400" /> Dừng ghi
          </SecondaryButton>
        ) : (
          <SecondaryButton onClick={() => void record()}>
            <Mic className="h-4 w-4" /> {url ? 'Ghi lại' : 'Ghi âm'}
          </SecondaryButton>
        )}
        {url && !recording && (
          <SecondaryButton onClick={() => player.playRange(line.start, line.end, { onEnd: playMine })}>
            So hai bản
          </SecondaryButton>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
    </div>
  );
}
