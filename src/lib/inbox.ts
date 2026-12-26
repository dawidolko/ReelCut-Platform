/* A recording chosen on another page waits here for the editor. The same store as the editor's files, opened without any editor code.
   takeInbox: Takes the waiting recordings out, once. */
export type Stores = 'files' | 'project' | 'projects';

export function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('reelcut', 2);
    request.onupgradeneeded = () => {
      for (const name of ['files', 'project', 'projects']) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  });
}

export async function withStore<T>(store: Stores, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openStore();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = work(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }).finally(() => db.close());
}

const INBOX = 'inbox';
export const putInbox = (files: File[]) => withStore('files', 'readwrite', (s) => s.put(files, INBOX));

export async function takeInbox(): Promise<File[]> {
  const files = await withStore<unknown>('files', 'readonly', (s) => s.get(INBOX)).catch(() => null);
  if (!Array.isArray(files) || !files.length) return [];
  await withStore('files', 'readwrite', (s) => s.delete(INBOX));
  return files.filter((f): f is File => f instanceof File);
}
