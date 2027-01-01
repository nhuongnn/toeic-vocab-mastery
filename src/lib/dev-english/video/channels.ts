import type { AddedChannel, DevEnglishProgress } from '@/types/dev-english';
import { videoChannels } from '@/data/dev-english/video-channels';
import { parseVideoId } from './youtube';

export const CHANNEL_ID = /^UC[\w-]{22}$/;
/** The daily job reads every added channel, so an account cannot add them without end. */
export const MAX_ADDED_CHANNELS = 10;
/** One list can show the videos of this many channels. Above the built-in and added ones together, since undoing a deletion can go over the limit. */
const MAX_LISTED_CHANNELS = 30;
/** Fills rows of two and of three. */
export const VIDEOS_PER_PAGE = 12;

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

/** Reads channel ids with commas between them. Null when one is wrong, or there are none or too many. */
export function parseChannelIds(text: string): string[] | null {
  const ids = [...new Set(text.split(','))];
  return ids.length <= MAX_LISTED_CHANNELS && ids.every((id) => CHANNEL_ID.test(id)) ? ids : null;
}

const isBuiltIn = (id: string) => videoChannels.some((channel) => channel.id === id);

/** What the learner sees, what they added, and the built-in channels they deleted. */
export function listChannels({ channels }: Pick<DevEnglishProgress, 'channels'>) {
  const added = Object.entries(channels)
    .filter(([id]) => !isBuiltIn(id))
    .sort(([, a], [, b]) => a.addedAt.localeCompare(b.addedAt))
    .map(([id, { name }]) => ({ id, name, noteVi: '' }));
  const builtIn = videoChannels.map(({ id, name, noteVi }) => ({ id, name, noteVi }));
  return {
    shown: [...builtIn.filter(({ id }) => !channels[id]), ...added],
    added,
    deleted: builtIn.filter(({ id }) => channels[id]),
  };
}

/** Also brings back a built-in channel that was deleted. */
export function addChannel(progress: DevEnglishProgress, id: string, channel: AddedChannel): DevEnglishProgress {
  if (isBuiltIn(id)) return progress.channels[id] ? without(progress, id, channel.addedAt) : progress;
  return { ...progress, channels: { ...progress.channels, [id]: channel }, updatedAt: channel.addedAt };
}

/**
 * A built-in channel cannot leave the list in the code, so an entry under its id marks it as deleted. A field
 * of its own would be lost whenever the Android app, which does not know it, saves the progress.
 */
export function removeChannel(progress: DevEnglishProgress, id: string, now: Date = new Date()): DevEnglishProgress {
  const builtIn = videoChannels.find((channel) => channel.id === id);
  if (!builtIn) return without(progress, id, now.toISOString());
  const mark: AddedChannel = { name: builtIn.name, addedAt: now.toISOString() };
  return { ...progress, channels: { ...progress.channels, [id]: mark }, updatedAt: mark.addedAt };
}

function without(progress: DevEnglishProgress, id: string, updatedAt: string): DevEnglishProgress {
  const channels = { ...progress.channels };
  delete channels[id];
  return { ...progress, channels, updatedAt };
}
