/* Autosave in IndexedDB: the project as data and the added files as blobs, all on this device. */
import type { Project } from '@/lib/project';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('reelcut', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('files');
      request.result.createObjectStore('project');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(store: 'files' | 'project', mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = work(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }).finally(() => db.close());
}

export const saveFile = (id: string, blob: Blob) => run('files', 'readwrite', (s) => s.put(blob, id));
export const readFile = (id: string) => run<Blob | undefined>('files', 'readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>);
export const saveProject = (project: Project) => run('project', 'readwrite', (s) => s.put(project, 'current'));
export const readProject = () => run<Project | undefined>('project', 'readonly', (s) => s.get('current') as IDBRequest<Project | undefined>);

export async function clearAll(): Promise<void> {
  await run('files', 'readwrite', (s) => s.clear());
  await run('project', 'readwrite', (s) => s.clear());
}
