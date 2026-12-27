import type { FeedVideo } from '@/types/dev-english';
import { CHANNEL_ID, parseChannelInput } from './channels';
import { parseFeed, parseFeedName } from './feed';

const TIMEOUT_MS = 12_000;
const YOUTUBE = 'https://www.youtube.com';

/** The newest videos of a channel, about 15. Null when there is no such channel. */
export async function fetchChannel(id: string): Promise<{ name: string; videos: FeedVideo[] } | null> {
  if (!CHANNEL_ID.test(id)) return null;
  const res = await fetch(`${YOUTUBE}/feeds/videos.xml?channel_id=${id}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`feed answered HTTP ${res.status}`);
  const xml = await res.text();
  return { name: parseFeedName(xml), videos: parseFeed(xml) };
}

async function askResolver(path: string): Promise<string | undefined> {
  const res = await fetch(`${YOUTUBE}/youtubei/v1/navigation/resolve_url?prettyPrint=false`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en' } },
      url: `${YOUTUBE}${path}`,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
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
