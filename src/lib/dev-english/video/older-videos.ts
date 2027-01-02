import { VIDEOS_PER_PAGE } from './channels';
import { fetchPublishedAt, walkChannel } from './channels-server';
import type { ListedVideo } from './feed';
import { findPageOf, readStoredIds, storeVideos } from './videos-db';

/** Two pages of the list. Each video costs one more request to YouTube, for its date. */
const MAX_NEW = 2 * VIDEOS_PER_PAGE;
const DATES_AT_ONCE = 6;
/** No further part of the channel's list is asked for after this. */
const WALK_MS = 35_000;

export interface OlderVideos {
  added: number;
  /** Where the newest of the added videos is in the list of the channel. Null when none were added. */
  page: number | null;
  /** The database now has every video of the channel. */
  done: boolean;
}

/** Stores the newest videos of a channel that the database does not have yet. */
export async function loadOlderVideos(channelId: string): Promise<OlderVideos> {
  const stopAt = Date.now() + WALK_MS;
  const unknown: ListedVideo[] = [];
  let done = true;
  for await (const videos of walkChannel(channelId)) {
    if (videos.length > 0) {
      const stored = await readStoredIds(videos.map(({ id }) => id));
      unknown.push(...videos.filter(({ id }) => !stored.has(id)));
    }
    // One more than needed shows that there is something left for the next time.
    if (unknown.length > MAX_NEW) {
      done = false;
      break;
    }
    if (Date.now() > stopAt) {
      if (unknown.length === 0) throw new Error('the list of the channel is too long');
      done = false;
      break;
    }
  }
  if (unknown.length === 0) return { added: 0, page: null, done };

  const wanted = unknown.slice(0, MAX_NEW);
  const dated: (ListedVideo & { channelId: string; publishedAt: string })[] = [];
  for (let at = 0; at < wanted.length; at += DATES_AT_ONCE) {
    const some = wanted.slice(at, at + DATES_AT_ONCE);
    const dates = await Promise.all(some.map(({ id }) => fetchPublishedAt(id)));
    some.forEach((video, index) => {
      const publishedAt = dates[index];
      if (publishedAt) dated.push({ ...video, channelId, publishedAt });
    });
    // YouTube has stopped answering, so the rest would fail too.
    if (dated.length === 0) throw new Error('YouTube gives no dates');
  }
  if (!(await storeVideos(dated))) throw new Error('cannot store the videos');
  const newest = dated.reduce((latest, { publishedAt }) => (publishedAt > latest ? publishedAt : latest), '');
  // Videos without a date are not stored, so the next time finds them again.
  return { added: dated.length, page: await findPageOf(channelId, newest), done: done && dated.length === wanted.length };
}
