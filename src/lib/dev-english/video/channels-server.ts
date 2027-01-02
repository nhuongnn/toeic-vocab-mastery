import type { FeedVideo } from '@/types/dev-english';
import { CHANNEL_ID, parseChannelInput } from './channels';
import { parseFeed, parseFeedName, parsePlaylist, type ListedVideo } from './feed';

const TIMEOUT_MS = 12_000;
const YOUTUBE = 'https://www.youtube.com';
const WEB_CLIENT = { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en' };

/** Asks YouTube in the way its own website does. */
function askYouTube(path: string, body: object): Promise<Response> {
  return fetch(`${YOUTUBE}/youtubei/v1/${path}?prettyPrint=false`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: { client: WEB_CLIENT }, ...body }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** The newest videos of a channel, about 15. Null when there is no such channel. */
export async function fetchChannel(id: string): Promise<{ name: string; videos: FeedVideo[] } | null> {
  if (!CHANNEL_ID.test(id)) return null;
  const res = await fetch(`${YOUTUBE}/feeds/videos.xml?channel_id=${id}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`feed answered HTTP ${res.status}`);
  const xml = await res.text();
  return { name: parseFeedName(xml), videos: parseFeed(xml) };
}

/** All videos of a channel except Shorts and live streams, newest first, about 100 in each part. */
export async function* walkChannel(id: string): AsyncGenerator<ListedVideo[]> {
  // YouTube keeps this playlist for every channel. Its id is that of the channel with other first letters.
  let ask: object = { browseId: `VLUULF${id.slice(2)}` };
  for (;;) {
    const res = await askYouTube('browse', ask);
    // A channel that only has Shorts has no such playlist.
    if (res.status === 404) return;
    if (!res.ok) throw new Error(`playlist answered HTTP ${res.status}`);
    const { videos, next } = parsePlaylist(await res.json());
    yield videos;
    if (!next) return;
    ask = { continuation: next };
  }
}

/** When a video was published, as an ISO time. Null when YouTube does not say. */
export async function fetchPublishedAt(videoId: string): Promise<string | null> {
  // The first answer is small and has the time of day. The second is large and only has the day.
  for (const [path, pattern] of [
    ['player', /"publishDate":"([^"]+)"/],
    ['next', /"publishDate":\{"simpleText":"([^"]+)"/],
  ] as const) {
    try {
      const res = await askYouTube(path, { videoId });
      const date = new Date((await res.text()).match(pattern)?.[1] ?? '');
      if (!Number.isNaN(date.getTime())) return date.toISOString();
    } catch (err) {
      console.warn('[Dev English] Video date failed:', err instanceof Error ? err.message : err);
    }
  }
  return null;
}

async function askResolver(path: string): Promise<string | undefined> {
  const res = await askYouTube('navigation/resolve_url', { url: `${YOUTUBE}${path}` });
  return (await res.text()).match(/"browseId":"(UC[\w-]{22})"/)?.[1];
}

async function readPage(path: string): Promise<string | undefined> {
  const res = await fetch(`${YOUTUBE}${path}`, { headers: { 'Accept-Language': 'en' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return (await res.text()).match(/(?:"externalId":"|<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/)(UC[\w-]{22})/)?.[1];
}

/** The channel id behind what the learner typed. */
export async function resolveChannelId(input: string): Promise<string | null> {
  const parsed = parseChannelInput(input);
  if (!parsed) return null;
  if (parsed.kind === 'id') return parsed.id;
  let path: string;
  if (parsed.kind === 'path') path = parsed.path;
  else {
    const link = encodeURIComponent(`${YOUTUBE}/watch?v=${parsed.videoId}`);
    const res = await fetch(`${YOUTUBE}/oembed?format=json&url=${link}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const channel = parseChannelInput(((await res.json()) as { author_url?: string }).author_url ?? '');
    if (channel?.kind === 'id') return channel.id;
    if (channel?.kind !== 'path') return null;
    path = channel.path;
  }
  for (const find of [askResolver, readPage]) {
    try {
      const id = await find(path);
      if (id) return id;
    } catch (err) {
      console.warn('[Dev English] Channel lookup failed:', err instanceof Error ? err.message : err);
    }
  }
  return null;
}
