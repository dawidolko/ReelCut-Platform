/* Optional model files: whether this site has them, putting them into the browser's storage once, and taking them out again.
   CACHE: The service worker answers from the same store, so the files work without a connection.
   modelState: `absent`: this copy of the site has no such model. `offered`: it can be loaded. `ready`: it is
   on this device.
   installModel: Loads what is missing. Files that arrived stay when the loading is stopped, so the next try
   goes on from there. */
import { filesOf, modelFor, readManifest, sizeOf, type Manifest, type Model, type ModelJob } from '@/lib/models';

const CACHE = 'reelcut-models';
const ROOT = '/models/';

let known: Promise<Manifest | null> | null = null;
export const readModels = () => (known ??= fetch(`${ROOT}manifest.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then(readManifest).catch(() => null));

export type ModelState =
  | { state: 'absent' }
  | { state: 'ready' | 'offered'; manifest: Manifest; model: Model; bytes: number };

const store = () => (typeof caches === 'undefined' ? Promise.reject(new Error('no-cache')) : caches.open(CACHE));

export async function modelState(job: ModelJob): Promise<ModelState> {
  const manifest = await readModels();
  const model = modelFor(manifest, job);
  if (!manifest || !model) return { state: 'absent' };
  const files = filesOf(manifest, model);
  const cache = await store().catch(() => null);
  const there = cache ? await Promise.all(files.map((f) => cache.match(ROOT + f.path))) : [undefined];
  return { state: there.every(Boolean) ? 'ready' : 'offered', manifest, model, bytes: sizeOf(files) };
}

export async function installModel(manifest: Manifest, model: Model, signal: AbortSignal, onProgress: (share: number) => void): Promise<void> {
  const cache = await store();
  const files = filesOf(manifest, model);
  const total = Math.max(1, sizeOf(files));
  let done = 0;
  for (const file of files) {
    const url = ROOT + file.path;
    if (!(await cache.match(url))) {
      const response = await fetch(url, { signal });
      if (!response.ok || !response.body) throw new Error('download');
      let own = 0;
      const count = new TransformStream<Uint8Array, Uint8Array>({ transform: (chunk, out) => ((own += chunk.length), onProgress(Math.min(1, (done + own) / total)), out.enqueue(chunk)) });
      const headers = new Headers({ 'content-type': response.headers.get('content-type') ?? 'application/octet-stream' });
      await cache.put(url, new Response(response.body.pipeThrough(count), { headers }));
    }
    done += file.bytes;
    onProgress(Math.min(1, done / total));
  }
}

export const removeModels = () => (typeof caches === 'undefined' ? Promise.resolve(false) : caches.delete(CACHE));
