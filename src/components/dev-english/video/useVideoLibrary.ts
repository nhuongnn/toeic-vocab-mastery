import { useCallback, useEffect, useState } from 'react';
import type { VideoLibrary } from '@/types/dev-english';

const URL_BASE = '/api/dev-english/videos/library';
const POLL_MS = 1500;

export function getFileUrl(id: string): string {
  return `${URL_BASE}/${id}/file`;
}

/** Videos saved on this machine. `library` is null until the first answer. */
export function useVideoLibrary() {
  const [library, setLibrary] = useState<VideoLibrary | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Id of the video being started or deleted. */
  const [busyId, setBusyId] = useState<string | null>(null);

  const request = useCallback(async (path: string, init?: RequestInit) => {
    const res = await fetch(`${URL_BASE}${path}`, init);
    const data = (await res.json()) as VideoLibrary & { error?: string };
    if (!res.ok) throw new Error(data.error);
    setLibrary(data);
  }, []);

  const running = library?.downloads.some(({ status }) => status === 'running') ?? false;
  useEffect(() => {
    const refresh = () => request('').catch(() => undefined);
    void refresh();
    if (!running) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [request, running]);

  const change = async (id: string, path: string, init: RequestInit) => {
    setBusyId(id);
    setError(null);
    try {
      await request(path, init);
    } catch (err) {
      setError((err instanceof Error && err.message) || 'Không gọi được app trên máy.');
    } finally {
      setBusyId(null);
    }
  };

  return {
    library,
    error,
    busyId,
    download: (id: string) =>
      change(id, '', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }),
    remove: (id: string) => change(id, `/${id}`, { method: 'DELETE' }),
  };
}

export type VideoLibraryControls = ReturnType<typeof useVideoLibrary>;

export function formatSize(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(mb))} MB`;
}
