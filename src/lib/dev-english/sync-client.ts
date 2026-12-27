import type { SupabaseClient } from '@supabase/supabase-js';
import { getDevEnglishProgress, updateDevEnglish } from '@/hooks/useDevEnglishProgress';
import { createEmptyProgress, parseProgress } from './progress';
import type { LocalProgress, RemoteProgress, SyncBase } from './sync';

const TABLE = 'dev_english_progress';
const BASE_KEY = 'dev_english_sync_v1';
const stashKey = (userId: string) => `dev_english_of_${userId}`;
const TIMEOUT_MS = 20_000;
const DUPLICATE_KEY = '23505';

export function createRemote(client: SupabaseClient, userId: string): RemoteProgress {
  const signal = () => AbortSignal.timeout(TIMEOUT_MS);
  const read = async (columns: string) => {
    const { data, error } = await client.from(TABLE).select(columns).eq('user_id', userId).abortSignal(signal()).maybeSingle();
    if (error) throw new Error(error.message);
    return data as unknown as { revision: number; data: unknown } | null;
  };
  return {
    readRevision: async () => (await read('revision'))?.revision ?? null,
    read: () => read('revision, data'),
    insert: async (data) => {
      const { error } = await client.from(TABLE).insert({ user_id: userId, data, revision: 1 }).abortSignal(signal());
      if (error && error.code !== DUPLICATE_KEY) throw new Error(error.message);
      return !error;
    },
    replace: async (data, revision) => {
      const { data: rows, error } = await client
        .from(TABLE)
        .update({ data, revision: revision + 1, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('revision', revision)
        .select('revision')
        .abortSignal(signal());
      if (error) throw new Error(error.message);
      return rows.length > 0;
    },
  };
}

function parseBase(raw: string | null): SyncBase | null {
  try {
    const base = JSON.parse(raw ?? 'null') as SyncBase | null;
    if (typeof base?.userId !== 'string' || typeof base.revision !== 'number' || base.data?.version !== 1) return null;
    return { ...base, data: parseProgress(JSON.stringify(base.data)) };
  } catch {
    return null;
  }
}

export const localProgress: LocalProgress = {
  read: getDevEnglishProgress,
  update: updateDevEnglish,
  readBase: () => parseBase(localStorage.getItem(BASE_KEY)),
  writeBase: (base) => {
    try {
      localStorage.setItem(BASE_KEY, JSON.stringify(base));
    } catch {
      // An old base could be taken for the learner's deletions. Without one, both sides are simply joined.
      localStorage.removeItem(BASE_KEY);
    }
  },
};

/** Two people may use one browser. The progress of the other account is put aside, not mixed into this one. */
export function switchAccount(userId: string): void {
  const base = localProgress.readBase();
  if (!base || base.userId === userId) return;
  // Throws when the storage is full, before anything is replaced.
  localStorage.setItem(stashKey(base.userId), JSON.stringify({ progress: getDevEnglishProgress(), base }));
  const raw = localStorage.getItem(stashKey(userId));
  const stash = raw ? (JSON.parse(raw) as { progress: unknown; base: unknown }) : null;
  localProgress.writeBase(parseBase(JSON.stringify(stash?.base ?? null)) ?? { userId, revision: 0, data: createEmptyProgress() });
  updateDevEnglish(() => (stash ? parseProgress(JSON.stringify(stash.progress)) : createEmptyProgress()));
  localStorage.removeItem(stashKey(userId));
}
