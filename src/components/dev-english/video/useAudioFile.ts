import { useEffect, useState } from 'react';
import { readAudio, removeAudio, storeAudio } from '@/lib/dev-english/video/audio-store';

/** A file of another length belongs to another video, and its captions would not fit. */
const MAX_DIFFERENCE_SECONDS = 5;
const PROBE_TIMEOUT_MS = 15_000;

/** Length of a sound file in seconds, or null when the browser cannot play it. */
function probe(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio();
    const finish = (seconds: number | null) => {
      clearTimeout(timer);
      audio.removeAttribute('src');
      resolve(seconds);
    };
    const timer = setTimeout(() => finish(null), PROBE_TIMEOUT_MS);
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(null);
    audio.preload = 'metadata';
    audio.src = url;
  });
}

/** The sound of a video that the learner added in this browser. */
export function useAudioFile(videoId: string) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    readAudio(videoId).then(
      (found) => {
        if (!stale) setBlob(found);
      },
      (err) => console.warn('[Dev English] Không đọc được file âm thanh:', err)
    );
    return () => {
      stale = true;
    };
  }, [videoId]);

  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address exists only while this effect does
    setUrl(next);
    return () => {
      setUrl(null);
      URL.revokeObjectURL(next);
    };
  }, [blob]);

  const add = async (file: File, expectedSeconds: number): Promise<boolean> => {
    setBusy(true);
    setError(null);
    const probeUrl = URL.createObjectURL(file);
    try {
      const seconds = await probe(probeUrl);
      if (seconds === null) {
        setError('Trình duyệt này không phát được file đó. Hãy dùng file .m4a hoặc .mp3.');
        return false;
      }
      if (expectedSeconds > 0 && Math.abs(seconds - expectedSeconds) > MAX_DIFFERENCE_SECONDS) {
        setError('File này dài khác video, nên có lẽ là của video khác.');
        return false;
      }
      await storeAudio(videoId, file);
      // Asks the browser not to clear it when space runs low.
      void navigator.storage?.persist?.().catch(() => undefined);
      setBlob(file);
      return true;
    } catch (err) {
      console.warn('[Dev English] Không lưu được file âm thanh:', err);
      setError('Không lưu được file. Có thể máy đã hết chỗ trống.');
      return false;
    } finally {
      URL.revokeObjectURL(probeUrl);
      setBusy(false);
    }
  };
  const remove = async () => {
    await removeAudio(videoId).catch(() => undefined);
    setBlob(null);
  };

  return { url, busy, error, add, remove };
}

export type AudioFileControls = ReturnType<typeof useAudioFile>;
