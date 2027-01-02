import type { DevEnglishProgress, SessionRecord, VideoRecord } from '@/types/dev-english';
import type { SRSCard } from '@/types/progress';
import { createEmptyProgress, isProgressEmpty, parseProgress } from './progress';

/** What this browser and the account agreed on last time. Comparing with it tells a deletion from a new entry. */
export interface SyncBase {
  userId: string;
  revision: number;
  data: DevEnglishProgress;
}

/** The learner's row on the server. The writes answer false when another device was faster. */
export interface RemoteProgress {
  readRevision: () => Promise<number | null>;
  read: () => Promise<{ revision: number; data: unknown } | null>;
  insert: (data: DevEnglishProgress) => Promise<boolean>;
  replace: (data: DevEnglishProgress, revision: number) => Promise<boolean>;
}

export interface LocalProgress {
  read: () => DevEnglishProgress;
  update: (change: (progress: DevEnglishProgress) => DevEnglishProgress) => void;
  readBase: () => SyncBase | null;
  writeBase: (base: SyncBase) => void;
}

const MAX_ATTEMPTS = 5;

/** Groups that some version of the Android app does not know and drops when it saves. That is not a deletion. */
const DROPPED_GROUPS = ['blogs', 'podcasts'] as const;

/** Equal as JSON. The database changes the order of keys, so comparing the text would not do. */
export function isSame(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const [left, right] = [a as Record<string, unknown>, b as Record<string, unknown>];
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].every((key) => isSame(left[key], right[key]));
}

type Resolve<T> = (local: T, remote: T) => T;

/** The side that changed since `base` wins, also when the change is a deletion. Without a base nothing is deleted. */
function mergeGroup<T>(base: Record<string, T>, local: Record<string, T>, remote: Record<string, T>, resolve: Resolve<T>): Record<string, T> {
  const merged: Record<string, T> = {};
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const [was, mine, theirs] = [base[id], local[id], remote[id]];
    let kept: T | undefined;
    if (isSame(mine, theirs) || isSame(theirs, was)) kept = mine;
    else if (isSame(mine, was)) kept = theirs;
    else kept = mine === undefined || theirs === undefined ? (mine ?? theirs) : resolve(mine, theirs);
    if (kept !== undefined) merged[id] = kept;
  }
  return merged;
}

const latestReview: Resolve<SRSCard> = (a, b) => ((b.lastReview ?? '') > (a.lastReview ?? '') ? b : a);

/** A finished session stays finished. */
const furthestSession: Resolve<SessionRecord> = (a, b) => {
  if (a.status !== b.status) return a.status === 'done' ? a : b;
  return b.updatedAt > a.updatedAt ? b : a;
};

const latestVideo: Resolve<VideoRecord> = (a, b) => {
  const [older, newer] = b.updatedAt > a.updatedAt ? [a, b] : [b, a];
  return { ...newer, parts: { ...older.parts, ...newer.parts } };
};

export function mergeProgress(base: DevEnglishProgress | null, local: DevEnglishProgress, remote: DevEnglishProgress): DevEnglishProgress {
  const was = base ?? createEmptyProgress();
  const remoteIsNewer = remote.updatedAt > local.updatedAt;
  const newest = <T>(a: T, b: T): T => (remoteIsNewer ? b : a);
  return {
    version: 1,
    cards: mergeGroup(was.cards, local.cards, remote.cards, latestReview),
    sessions: mergeGroup(was.sessions, local.sessions, remote.sessions, furthestSession),
    mistakeDrills: mergeGroup(was.mistakeDrills, local.mistakeDrills, remote.mistakeDrills, newest),
    notes: mergeGroup(was.notes, local.notes, remote.notes, newest),
    videos: mergeGroup(was.videos, local.videos, remote.videos, latestVideo),
    channels: mergeGroup(was.channels, local.channels, remote.channels, newest),
    blogs: mergeGroup(was.blogs, local.blogs, remote.blogs, newest),
    podcasts: mergeGroup(was.podcasts, local.podcasts, remote.podcasts, latestVideo),
    updatedAt: remoteIsNewer ? remote.updatedAt : local.updatedAt,
  };
}

function readRemote(data: unknown): DevEnglishProgress {
  // Progress of a later app version would be read as empty, and then be overwritten.
  if ((data as { version?: unknown } | null)?.version !== 1) throw new Error('unknown version of the saved progress');
  return parseProgress(JSON.stringify(data));
}

/** Brings this browser and the account to the same progress. Throws when the account cannot be reached. */
export async function syncProgress(userId: string, store: LocalProgress, remote: RemoteProgress): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const saved = store.readBase();
    const base = saved?.userId === userId ? saved : null;
    let revision = await remote.readRevision();
    let theirs: DevEnglishProgress | null = null;
    let lacking: (typeof DROPPED_GROUPS)[number][] = [];
    if (revision !== null && revision === base?.revision) theirs = base.data;
    else if (revision !== null) {
      const row = await remote.read();
      if (!row) continue;
      revision = row.revision;
      theirs = readRemote(row.data);
      lacking = DROPPED_GROUPS.filter((group) => !(row.data as Record<string, unknown>)[group]);
      if (base) theirs = { ...theirs, ...Object.fromEntries(lacking.map((group) => [group, base.data[group]])) };
    }

    const mine = store.read();
    if (!theirs && isProgressEmpty(mine)) return;
    // An empty browser or a missing row means lost data, not that the learner deleted everything.
    const known = theirs && !isProgressEmpty(mine) ? (base?.data ?? null) : null;
    const merged = theirs ? mergeProgress(known, mine, theirs) : mine;

    if (revision === null) {
      if (!(await remote.insert(merged))) continue;
      revision = 1;
    } else if (!isSame(merged, theirs) || lacking.some((group) => Object.keys(merged[group]).length > 0)) {
      if (!(await remote.replace(merged, revision))) continue;
      revision++;
    }
    // The learner may have gone on in the meantime.
    if (!isSame(merged, mine)) store.update((current) => mergeProgress(mine, current, merged));
    store.writeBase({ userId, revision, data: merged });
    return;
  }
  throw new Error('other devices keep saving');
}
