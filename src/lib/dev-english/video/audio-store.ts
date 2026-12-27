/** Sound files the learner added in this browser, one per video. Kept apart from the transcripts, which are small. */

const DATABASE = 'dev_english_audio';
const STORE = 'files';

interface AudioFile {
  videoId: string;
  blob: Blob;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'videoId' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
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
}

export const readAudio = async (videoId: string): Promise<Blob | null> =>
  (await run<AudioFile | undefined>('readonly', (store) => store.get(videoId)))?.blob ?? null;
/** Fails when the device has no room left. */
export const storeAudio = (videoId: string, blob: Blob) => run('readwrite', (store) => store.put({ videoId, blob }));
export const removeAudio = (videoId: string) => run('readwrite', (store) => store.delete(videoId));
