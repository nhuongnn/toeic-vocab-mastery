import { useEffect, useState } from 'react';
import type { Episode, PodcastCaptions } from '@/types/dev-english';

/** Lists read on this page, so that moving between tabs and episodes does not load them again. */
const loaded = new Map<string, Episode[]>();

async function load(show: string): Promise<Episode[]> {
  const known = loaded.get(show);
  if (known) return known;
  const res = await fetch(`/api/dev-english/podcasts/episodes?show=${show}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { episodes } = (await res.json()) as { episodes: Episode[] };
  loaded.set(show, episodes);
  return episodes;
}

interface Lists {
  key: string;
  /** Newest first. */
  episodes: Episode[];
  /** Shows that did not answer. */
  missing: string[];
}

/** The episodes of these shows together. Null while loading. `showIds` has commas between the ids. */
export function useEpisodes(showIds: string) {
  const [attempt, setAttempt] = useState(0);
  const [lists, setLists] = useState<Lists | null>(null);
  const key = `${showIds} ${attempt}`;
  useEffect(() => {
    let cancelled = false;
    const ids = showIds.split(',').filter(Boolean);
    void Promise.allSettled(ids.map(load)).then((answers) => {
      if (cancelled) return;
      setLists({
        key,
        episodes: answers
          .flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []))
          .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
        missing: ids.filter((_, at) => answers[at].status === 'rejected'),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [showIds, key]);
  return { lists: lists?.key === key ? lists : null, retry: () => setAttempt(attempt + 1) };
}

/** How far the captions of all episodes go. Null until known, so nothing is claimed too early. */
export function usePodcastCaptions(): PodcastCaptions | null {
  const [captions, setCaptions] = useState<PodcastCaptions | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/dev-english/podcasts/captions', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const found = (await res.json()) as { captions: PodcastCaptions };
        if (!controller.signal.aborted) setCaptions(found.captions);
      })
      .catch((err) => {
        if (!controller.signal.aborted) console.warn('[Dev English] Podcast caption marks failed:', err);
      });
    return () => controller.abort();
  }, []);
  return captions;
}
