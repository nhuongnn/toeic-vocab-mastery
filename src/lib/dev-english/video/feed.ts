import type { FeedVideo } from '@/types/dev-english';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text: string): string {
  return text.replace(/&(?:#(\d+)|(\w+));/g, (whole, code: string, name: string) =>
    code ? String.fromCodePoint(Number(code)) : (ENTITIES[name] ?? whole)
  );
}

/** The name of the channel, which is the first title in its feed. */
export function parseFeedName(xml: string): string {
  return decode(xml.split('<entry>')[0].match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
}

/** Reads YouTube's channel feed. Shorts are left out: they are too short to practise with. */
export function parseFeed(xml: string): FeedVideo[] {
  return xml
    .split('<entry>')
    .slice(1)
    .flatMap((entry) => {
      const read = (pattern: RegExp) => decode(entry.match(pattern)?.[1] ?? '');
      const id = read(/<yt:videoId>([\w-]{11})<\/yt:videoId>/);
      if (!id || /<link[^>]+\/shorts\//.test(entry)) return [];
      return [
        {
          id,
          title: read(/<title>([^<]*)<\/title>/),
          author: read(/<name>([^<]*)<\/name>/),
          publishedAt: read(/<published>([^<]*)<\/published>/),
        },
      ];
    });
}
