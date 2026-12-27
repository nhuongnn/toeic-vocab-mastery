import type { AddedChannel, DevEnglishProgress } from '@/types/dev-english';
import { videoChannels } from '@/data/dev-english/video-channels';
import { parseVideoId } from './youtube';

export const CHANNEL_ID = /^UC[\w-]{22}$/;
/** The daily job reads every added channel, so an account cannot add them without end. */
export const MAX_ADDED_CHANNELS = 10;

export type ChannelInput = { kind: 'id'; id: string } | { kind: 'path'; path: string } | { kind: 'video'; videoId: string };

/** Understands a channel link in any form, "@name", a channel id, and the link of one of its videos. */
export function parseChannelInput(input: string): ChannelInput | null {
  const text = input.trim();
  if (CHANNEL_ID.test(text)) return { kind: 'id', id: text };
  if (/^@?[^\s/?#@:]{2,60}$/.test(text) && !/\.(com|be)$/i.test(text)) return { kind: 'path', path: `/@${text.replace(/^@/, '')}` };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const videoId = parseVideoId(url.href);
  if (videoId) return { kind: 'video', videoId };
  if (!/^(www\.|m\.)?youtube\.com$/.test(url.hostname)) return null;
  const [first, second] = url.pathname.split('/').filter(Boolean);
  if (first === 'channel' && CHANNEL_ID.test(second ?? '')) return { kind: 'id', id: second };
  if (first?.length > 1 && /^(@|%40)/i.test(first)) return { kind: 'path', path: `/${first}` };
  if ((first === 'c' || first === 'user') && second) return { kind: 'path', path: `/${first}/${second}` };
  return null;
}

export function addChannel(progress: DevEnglishProgress, id: string, channel: AddedChannel): DevEnglishProgress {
  if (videoChannels.some((known) => known.id === id)) return progress;
  return { ...progress, channels: { ...progress.channels, [id]: channel }, updatedAt: channel.addedAt };
}

export function removeChannel(progress: DevEnglishProgress, id: string, now: Date = new Date()): DevEnglishProgress {
  const channels = { ...progress.channels };
  delete channels[id];
  return { ...progress, channels, updatedAt: now.toISOString() };
}
