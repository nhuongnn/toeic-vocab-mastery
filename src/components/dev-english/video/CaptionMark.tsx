'use client';

import React, { useEffect, useState } from 'react';
import { Captions, CaptionsOff } from 'lucide-react';
import type { VideoTranscript } from '@/types/dev-english';
import { listTranscripts } from '@/lib/dev-english/video/transcript-store';

type Sources = Record<string, VideoTranscript['source']>;

/** Who wrote the captions of these videos. Null until known, so nothing is claimed too early. */
export function useCaptionSources(ids: string[]): Sources | null {
  const key = [...ids].sort().join(',');
  const [found, setFound] = useState<{ key: string; sources: Sources } | null>(null);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const [res, here] = await Promise.all([
          fetch(`/api/dev-english/videos/captions?ids=${key}`, { signal: controller.signal }),
          // Captions pasted by the learner are only in this browser.
          listTranscripts(),
        ]);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { sources } = (await res.json()) as { sources: Sources };
        if (!controller.signal.aborted) setFound({ key, sources: { ...here, ...sources } });
      } catch (err) {
        if (!controller.signal.aborted) console.warn('[Dev English] Caption marks failed:', err);
      }
    })();
    return () => controller.abort();
  }, [key]);
  return found?.key === key ? found.sources : null;
}

export function CaptionMark({ id, sources }: { id: string; sources: Sources | null }) {
  if (!sources) return null;
  const source = sources[id];
  const Icon = source ? Captions : CaptionsOff;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${source ? 'font-medium text-emerald-400' : 'text-slate-400'}`}>
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      {source === 'ai' ? 'Phụ đề AI' : source ? 'Có phụ đề' : 'Chưa có phụ đề'}
    </span>
  );
}
