import { supabaseAdmin } from '@/lib/supabase';
import type { FeedVideo } from '@/types/dev-english';
import { VIDEOS_PER_PAGE } from './channels';

/** The videos of the channels in the database. A failure here never stops a list from being shown. */

const TABLE = 'dev_english_videos';
const TIMEOUT_MS = 8000;

export type ChannelVideo = FeedVideo & { channelId: string };

/** Adds new videos and corrects known ones. Only call this with what the server itself read from YouTube. */
export async function storeVideos(videos: ChannelVideo[]): Promise<void> {
  // One video twice in the same request is an error.
  const rows = [...new Map(videos.map((video) => [video.id, video])).values()]
    .filter(({ publishedAt }) => !Number.isNaN(Date.parse(publishedAt)))
    .map(({ id, channelId, title, author, publishedAt }) => ({ video_id: id, channel_id: channelId, title, author, published_at: publishedAt }));
  if (!supabaseAdmin || rows.length === 0) return;
  try {
    const { error } = await supabaseAdmin.from(TABLE).upsert(rows).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
  } catch (err) {
    console.warn('[Dev English] Cannot store videos:', err instanceof Error ? err.message : err);
  }
}

/** One page of the videos of these channels together, newest first. Null when the database has none or does not answer. */
export async function readVideoPage(channelIds: string[], page: number): Promise<{ videos: FeedVideo[]; total: number } | null> {
  if (!supabaseAdmin) return null;
  try {
    const from = (page - 1) * VIDEOS_PER_PAGE;
    const { data, count, error } = await supabaseAdmin
      .from(TABLE)
      .select('id:video_id, title, author, publishedAt:published_at', { count: 'exact' })
      .in('channel_id', channelIds)
      .order('published_at', { ascending: false })
      .order('video_id')
      .range(from, from + VIDEOS_PER_PAGE - 1)
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
    return count ? { videos: data, total: count } : null;
  } catch (err) {
    console.warn('[Dev English] Cannot read videos:', err instanceof Error ? err.message : err);
    return null;
  }
}

/** The newest video of each channel, newest first. Channels without videos are left out. Null when the database does not answer. */
export async function readNewestOfEach(channelIds: string[]): Promise<FeedVideo[] | null> {
  const db = supabaseAdmin;
  if (!db) return null;
  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const found = await Promise.all(
      channelIds.map(async (channelId) => {
        const { data, error } = await db
          .from(TABLE)
          .select('id:video_id, title, author, publishedAt:published_at')
          .eq('channel_id', channelId)
          .order('published_at', { ascending: false })
          .order('video_id')
          .limit(1)
          .abortSignal(signal);
        if (error) throw new Error(error.message);
        return data as FeedVideo[];
      })
    );
    return found.flat().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  } catch (err) {
    console.warn('[Dev English] Cannot read the newest videos:', err instanceof Error ? err.message : err);
    return null;
  }
}
