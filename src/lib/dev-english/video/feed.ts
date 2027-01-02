import type { FeedVideo } from '@/types/dev-english';
import { VIDEO_ID } from './youtube';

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

export type ListedVideo = Pick<FeedVideo, 'id' | 'title' | 'author'>;

interface Lockup {
  contentId?: string;
  contentType?: string;
  metadata?: {
    lockupMetadataViewModel?: {
      title?: { content?: string };
      metadata?: { contentMetadataViewModel?: { metadataRows?: { metadataParts?: { text?: { content?: string } }[] }[] } };
    };
  };
}

/**
 * Reads one part of a playlist as YouTube's own website gets it. `next` asks for the part after it, and is null
 * at the end. Videos for paying members are left out. Dates are not there, only "3 months ago".
 */
export function parsePlaylist(answer: unknown): { videos: ListedVideo[]; next: string | null } {
  const videos: ListedVideo[] = [];
  let next: string | null = null;
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      if (key === 'lockupViewModel') {
        const { contentId = '', contentType, metadata } = value as Lockup;
        const details = metadata?.lockupMetadataViewModel;
        const title = details?.title?.content;
        if (contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO' || !VIDEO_ID.test(contentId) || !title) continue;
        if (JSON.stringify(value).includes('MEMBERS_ONLY')) continue;
        const author = details.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content ?? '';
        videos.push({ id: contentId, title, author });
      } else if (key === 'continuationCommand' && typeof (value as { token?: unknown })?.token === 'string') {
        next = (value as { token: string }).token;
      } else visit(value);
    }
  };
  visit(answer);
  return { videos, next };
}
