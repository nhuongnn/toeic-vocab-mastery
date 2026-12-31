import type { StoredArticle } from './store';

/**
 * Articles the learner chose to keep. Signed in, they are kept in the account as well.
 * `savedBy` is set once the account has this very version. Without it, the article still has to be sent.
 */

export interface SavedRow {
  id: string;
  blogId: string;
  title: string;
  site: string;
  savedAt: string;
}

export interface LocalArticles {
  read: (id: string) => Promise<StoredArticle | undefined>;
  readAll: () => Promise<StoredArticle[]>;
  /** False when the browser did not keep it. */
  put: (entry: StoredArticle) => Promise<boolean>;
  remove: (id: string) => Promise<unknown>;
}

/** The learner's articles in the account. Everything throws when it cannot be reached. */
export interface RemoteArticles {
  userId: string;
  list: () => Promise<SavedRow[]>;
  read: (id: string) => Promise<StoredArticle | null>;
  put: (entry: StoredArticle) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

/** What another account saved in this browser does not count. */
export const isSavedFor = (entry: StoredArticle, userId: string | undefined): boolean =>
  Boolean(entry.savedAt) && (!entry.savedBy || entry.savedBy === userId);

export const withoutSaved = (entry: StoredArticle): StoredArticle => ({ ...entry, savedAt: undefined, savedBy: undefined });

/** Joins what this browser and the account have of one article. AI work of either side is never lost. */
export function joinArticle(mine: StoredArticle | undefined, theirs: StoredArticle | null, userId: string): StoredArticle | undefined {
  if (!theirs) return mine?.savedBy === userId ? withoutSaved(mine) : mine; // Deleted on another device.
  if (!mine) return { ...theirs, savedBy: userId };
  const isSent = mine.savedBy === userId;
  return {
    ...theirs,
    translation: { ...theirs.translation, ...mine.translation },
    summary: mine.summary ?? theirs.summary,
    study: mine.study ?? theirs.study,
    // After sending, a shorter talk in the account means that it was cleared on another device.
    chat: isSent || theirs.chat.length >= mine.chat.length ? theirs.chat : mine.chat,
    savedBy: isSent ? userId : undefined,
  };
}

const toRow = ({ id, blogId, article, savedAt = '' }: StoredArticle): SavedRow => ({ id, blogId, title: article.title, site: article.site, savedAt });

/** The saved articles, newest first. Sends those the account does not have yet. */
export async function listSaved(local: LocalArticles, remote: RemoteArticles | null): Promise<{ rows: SavedRow[]; isComplete: boolean }> {
  const mine = (await local.readAll()).filter((entry) => isSavedFor(entry, remote?.userId));
  const sort = (rows: SavedRow[]) => rows.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
  if (!remote) return { rows: sort(mine.map(toRow)), isComplete: true };
  try {
    const rows = new Map((await remote.list()).map((row) => [row.id, row]));
    let isComplete = true;
    for (const entry of mine) {
      if (entry.savedBy) {
        if (!rows.has(entry.id)) await local.put(withoutSaved(entry));
        continue;
      }
      const theirs = rows.has(entry.id);
      if (!theirs) rows.set(entry.id, toRow(entry));
      try {
        const joined = joinArticle(entry, theirs ? await remote.read(entry.id) : null, remote.userId) ?? entry;
        await remote.put(joined);
        await local.put({ ...joined, savedBy: remote.userId });
      } catch {
        isComplete = false;
      }
    }
    return { rows: sort([...rows.values()]), isComplete };
  } catch {
    return { rows: sort(mine.map(toRow)), isComplete: false };
  }
}

/** Deletes a saved article with everything the AI wrote about it. Returns it, so that it can be put back. */
export async function deleteSaved(id: string, local: LocalArticles, remote: RemoteArticles | null): Promise<StoredArticle | undefined> {
  const mine = await local.read(id);
  const theirs = remote ? await remote.read(id) : null;
  await remote?.remove(id);
  await local.remove(id);
  const last = remote ? (theirs ? joinArticle(mine, theirs, remote.userId) : mine) : mine;
  return last && { ...last, savedBy: undefined };
}

/** Keeps an article here and in the account. Says where it ended up. */
export async function keepSaved(entry: StoredArticle, local: LocalArticles, remote: RemoteArticles | null): Promise<{ isLocal: boolean; isSent: boolean }> {
  let isSent = false;
  try {
    await remote?.put(entry);
    isSent = Boolean(remote);
  } catch (err) {
    console.warn('[Dev English] Cannot save the article to the account:', err instanceof Error ? err.message : err);
  }
  const isLocal = await local.put({ ...entry, savedBy: isSent ? remote?.userId : undefined });
  return { isLocal, isSent };
}
