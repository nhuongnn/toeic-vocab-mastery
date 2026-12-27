import type { VideoTranscript } from '@/types/dev-english';

/** Transcripts seen in this browser. Too big for localStorage, where the progress lives. */

const DATABASE = 'dev_english_videos';
const STORE = 'transcripts';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'videoId' });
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
    // Private windows can block it. The transcript is then fetched again on the next visit.
    console.warn('[Dev English] Không dùng được kho phụ đề:', err);
    return undefined;
  }
}

export const readTranscript = (videoId: string) =>
  run<VideoTranscript | undefined>('readonly', (store) => store.get(videoId));
export const readAllTranscripts = async () => (await run<VideoTranscript[]>('readonly', (store) => store.getAll())) ?? [];
/** Which videos have captions in this browser, and who wrote them. */
export const listTranscripts = async () =>
  Object.fromEntries((await readAllTranscripts()).map(({ videoId, source }) => [videoId, source]));
export const storeTranscript = (transcript: VideoTranscript) => run('readwrite', (store) => store.put(transcript));
export const removeTranscript = (videoId: string) => run('readwrite', (store) => store.delete(videoId));
