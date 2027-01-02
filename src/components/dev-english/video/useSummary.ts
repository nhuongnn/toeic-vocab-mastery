import { useEffect, useMemo, useRef, useState } from 'react';
import type { VideoLine, VideoSummary } from '@/types/dev-english';
import { useAuth } from '@/contexts/AuthContext';
import { getGuestId } from '@/lib/ai/guest-id';
import { getOwnKey } from '@/lib/dev-english/video/own-parts';
import { addSummaries, joinLines, type SummaryAnswer } from '@/lib/dev-english/video/summary';
import { readStoredSummary, storeSummary } from '@/lib/dev-english/video/summary-store';
import { splitParts, type VideoPart } from '@/lib/dev-english/video/transcript';

/** The gist of a video and of its parts, written by AI when the learner asks for it. */
export function useSummary(videoId: string, title: string, lines: VideoLine[]) {
  const { user } = useAuth();
  const [summary, setSummary] = useState<VideoSummary>(() => readStoredSummary(videoId));
  /** Two answers can arrive one after the other: the second must keep the first. */
  const latest = useRef(summary);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parts = useMemo(() => splitParts(lines), [lines]);

  // Somebody may have had it summed up already, or the learner did on another device.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dev-english/videos/summary?id=${encodeURIComponent(videoId)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const shared = (await res.json()) as VideoSummary;
        if (controller.signal.aborted || (!shared.overall && Object.keys(shared.parts).length === 0)) return;
        latest.current = { ...latest.current, ...shared, parts: { ...latest.current.parts, ...shared.parts } };
        storeSummary(videoId, latest.current);
        setSummary(latest.current);
      })
      .catch((err) => {
        if (!controller.signal.aborted) console.warn('[Dev English] Shared summary failed:', err);
      });
    return () => controller.abort();
  }, [videoId]);

  const ask = async (wanted: VideoPart[], whole: boolean) => {
    setBusy(true);
    setError(null);
    const keys = wanted.map((part) => getOwnKey(lines, part));
    try {
      const res = await fetch('/api/dev-english/videos/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId,
          keys,
          title,
          whole,
          parts: wanted.map((part) => joinLines(lines, part)),
          userId: user?.id,
          userEmail: user?.email,
          guestId: user ? undefined : getGuestId(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as SummaryAnswer & { error?: string };
      if (!res.ok) throw new Error(data.error || 'AI chưa tóm tắt được. Thử lại sau ít phút.');
      latest.current = addSummaries(latest.current, keys, data);
      storeSummary(videoId, latest.current);
      setSummary(latest.current);
    } catch (err) {
      setError(err instanceof TypeError || !(err instanceof Error) ? 'Mất kết nối. Thử lại nhé.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return {
    overall: summary.overall,
    /** The ready-made parts. */
    parts,
    getPart: (part: VideoPart) => summary.parts[getOwnKey(lines, part)],
    busy,
    error,
    /** The whole video with all its ready-made parts, in one AI turn. */
    askAll: () => void ask(parts, true),
    askPart: (part: VideoPart) => void ask([part], false),
  };
}

export type SummaryControls = ReturnType<typeof useSummary>;
