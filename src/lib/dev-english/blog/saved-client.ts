import type { SupabaseClient } from '@supabase/supabase-js';
import type { RemoteArticles, SavedRow } from './saved';
import type { StoredArticle } from './store';

const TABLE = 'dev_english_articles';
const TIMEOUT_MS = 15_000;

/** Writes go out one after the other, so that a slow save cannot bring back an article deleted after it. */
let writes: Promise<unknown> = Promise.resolve();
function inOrder(write: () => Promise<void>): Promise<void> {
  const next = writes.then(write);
  writes = next.catch(() => undefined);
  return next;
}

export function createRemoteArticles(client: SupabaseClient, userId: string): RemoteArticles {
  const signal = () => AbortSignal.timeout(TIMEOUT_MS);
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };
  return {
    userId,
    list: async () => {
      const { data, error } = await client
        .from(TABLE)
        .select('id, blogId:blog_id, title, site, savedAt:saved_at')
        .eq('user_id', userId)
        .order('saved_at', { ascending: false })
        .abortSignal(signal());
      check(error);
      return (data ?? []) as SavedRow[];
    },
    read: async (id) => {
      const { data, error } = await client.from(TABLE).select('data').eq('user_id', userId).eq('id', id).abortSignal(signal()).maybeSingle();
      check(error);
      return (data?.data as StoredArticle | undefined) ?? null;
    },
    put: (entry) =>
      inOrder(async () => {
        const { id, blogId, article, savedAt } = entry;
        const row = { user_id: userId, id, blog_id: blogId, title: article.title, site: article.site, saved_at: savedAt, data: { ...entry, savedBy: undefined } };
        const { error } = await client.from(TABLE).upsert(row).abortSignal(signal());
        check(error);
      }),
    remove: (id) =>
      inOrder(async () => {
        const { error } = await client.from(TABLE).delete().eq('user_id', userId).eq('id', id).abortSignal(signal());
        check(error);
      }),
  };
}
