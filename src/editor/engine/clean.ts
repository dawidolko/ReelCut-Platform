/* Cleaned copies of the sound, made once per file and strength and kept next to the original.
   cleanAll: Everything a project asks for that is not ready yet, for example after it was opened again. */
import type { Project } from '@/lib/project';
import type { Asset, Assets } from './assets';

type Strength = 1 | 2 | 3;
const running = new WeakMap<Asset, Map<Strength, Promise<void>>>();

export function cleanSound(asset: Asset, strength: Strength, onProgress?: (share: number) => void): Promise<void> {
  if (!asset.sound || asset.cleaned.has(strength)) return Promise.resolve();
  const jobs = running.get(asset) ?? new Map<Strength, Promise<void>>();
  running.set(asset, jobs);
  const known = jobs.get(strength);
  if (known) return known;
  const job = new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL('./clean.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<{ share?: number; channels?: Float32Array[] }>) => {
      if (data.share !== undefined) return onProgress?.(data.share);
      asset.cleaned.set(strength, { channels: data.channels!, sampleRate: asset.sound!.sampleRate });
      worker.terminate();
      resolve();
    };
    worker.onerror = (event) => (worker.terminate(), reject(new Error(event.message || 'clean')));
    worker.postMessage({ channels: asset.sound!.channels, strength });
  }).finally(() => jobs.delete(strength));
  jobs.set(strength, job);
  return job;
}

export async function cleanAll(project: Project, assets: Assets): Promise<void> {
  for (const clip of project.clips) {
    const asset = clip.mediaId ? assets.get(clip.mediaId) : undefined;
    if (clip.clean && asset) await cleanSound(asset, clip.clean);
  }
}
