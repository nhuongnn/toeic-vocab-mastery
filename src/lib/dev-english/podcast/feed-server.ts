import type { Episode } from '@/types/dev-english';
import type { PodcastShow } from '@/data/dev-english/podcasts';
import { getShow, parseEpisodes } from './episodes';

const TIMEOUT_MS = 25_000;
/** The feeds are up to 5 MB, so one that was just read is used again. */
const FRESH_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; episodes: Episode[] }>();

/** All episodes of a show, newest first. */
export async function fetchEpisodes(show: PodcastShow): Promise<Episode[]> {
  const known = cache.get(show.id);
  if (known && Date.now() - known.at < FRESH_MS) return known.episodes;
  const res = await fetch(show.feed, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
  if (!res.ok) throw new Error(`feed of ${show.id} answered HTTP ${res.status}`);
  const episodes = parseEpisodes(await res.text(), show);
  if (episodes.length === 0) throw new Error(`feed of ${show.id} has no episodes`);
  cache.set(show.id, { at: Date.now(), episodes });
  return episodes;
}

export async function fetchEpisode(id: string): Promise<Episode | null> {
  const show = getShow(id);
  return (show && (await fetchEpisodes(show)).find((episode) => episode.id === id)) ?? null;
}
