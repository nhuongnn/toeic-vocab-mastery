import { useEffect, useRef, useState } from 'react';
import type { PodcastTranscript } from '@/types/dev-english';
import { useAuth } from '@/contexts/AuthContext';
import { readTranscript, storeTranscript } from '@/lib/dev-english/video/transcript-store';

type Answer = { transcript?: PodcastTranscript | null; error?: string };

/** The captions of an episode. They are made part by part, and each part can be used as soon as it is there. */
export function usePodcastTranscript(id: string) {
  const { session } = useAuth();
  const [transcript, setTranscript] = useState<PodcastTranscript | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = useRef(session?.access_token);
  useEffect(() => {
    // Making a long episode can outlive a token.
    token.current = session?.access_token;
  });
  /** Changes when the run has to end: the learner stopped it or left the page. */
  const run = useRef(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let found: PodcastTranscript | null = null;
      let failure: string | null = null;
      try {
        // Captions can be corrected later, so a copy that the browser kept is never used without asking.
        const res = await fetch(`/api/dev-english/podcasts/transcript?e=${id}`, { cache: 'no-cache' });
        const data = (await res.json()) as Answer;
        if (!res.ok) throw new Error(data.error);
        found = data.transcript ?? null;
        if (found?.lines.length) void storeTranscript(found);
      } catch (err) {
        // The copy in this browser also works without a network.
        found = ((await readTranscript(id)) as PodcastTranscript | undefined) ?? null;
        if (!found) failure = (!(err instanceof TypeError) && err instanceof Error && err.message) || 'Không lấy được phụ đề. Kiểm tra lại mạng.';
      }
      if (cancelled) return;
      setTranscript(found);
      setError(failure);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
      run.current += 1;
      setBusy(false);
    };
  }, [id]);

  const make = async () => {
    const mine = ++run.current;
    setBusy(true);
    setError(null);
    let reached = transcript?.reached ?? 0;
    try {
      while (mine === run.current) {
        const res = await fetch('/api/dev-english/podcasts/transcript', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.current}` },
          body: JSON.stringify({ id }),
        });
        const data = (await res.json().catch(() => ({}))) as Answer;
        // A part that arrives after the learner pressed stop is paid for, so it is shown. After leaving, nobody sees it.
        const next = data.transcript;
        if (!res.ok || !next) throw new Error(data.error || 'AI chưa tạo được phụ đề. Thử lại sau ít phút.');
        setTranscript(next);
        void storeTranscript(next);
        if (next.done) break;
        if (next.reached <= reached) throw new Error('AI chưa đi tiếp được từ chỗ này. Thử lại sau ít phút.');
        reached = next.reached;
      }
    } catch (err) {
      if (mine === run.current) setError(err instanceof TypeError || !(err instanceof Error) ? 'Mất kết nối. Phần đã có vẫn được giữ.' : err.message);
    } finally {
      if (mine === run.current) setBusy(false);
    }
  };

  return {
    transcript,
    loading,
    busy,
    error,
    canMake: Boolean(session),
    make: () => void make(),
    stop: () => {
      run.current += 1;
      setBusy(false);
    },
  };
}
