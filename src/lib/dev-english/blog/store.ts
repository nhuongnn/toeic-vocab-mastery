import type { ArticleMessage, BlogArticle, StudyItem, Summary } from '@/types/dev-english';

/** Articles opened in this browser with what the AI wrote about them, so that it is asked only once. */

export interface StoredArticle {
  /** The address of the article, or "pasted:…" for one without. */
  id: string;
  blogId: string;
  article: BlogArticle;
  /** Set when the learner pasted the text. */
  pastedAt?: string;
  /** From the Markdown of a block to its Vietnamese. A block that changes on the site is translated again. */
  translation: Record<string, string>;
  summary?: Summary;
  study?: StudyItem[];
  chat: ArticleMessage[];
}

const DATABASE = 'dev_english_blogs';
const STORE = 'articles';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const database = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(STORE, mode);
        const request = action(transaction.objectStore(STORE));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  } catch (err) {
    // Private windows can block it. The article is then read again on the next visit.
    console.warn('[Dev English] Không dùng được kho bài viết:', err);
    return undefined;
  }
}

export const readStored = (id: string) => run<StoredArticle | undefined>('readonly', (store) => store.get(id));
export const removeStored = (id: string) => run('readwrite', (store) => store.delete(id));
/** False when the browser did not keep it. */
export const storeArticle = async (entry: StoredArticle) => (await run('readwrite', (store) => store.put(entry))) !== undefined;
/** The articles pasted under a blog, newest first. */
export const listPasted = async (blogId: string) =>
  ((await run<StoredArticle[]>('readonly', (store) => store.getAll())) ?? [])
    .filter((entry) => entry.pastedAt && entry.blogId === blogId)
    .sort((a, b) => (b.pastedAt ?? '').localeCompare(a.pastedAt ?? ''));
