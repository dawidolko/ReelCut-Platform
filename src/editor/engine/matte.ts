/* Masks of a person: worked out a few times a second at a small size, kept on the device, and drawn over the full picture.
   maskAt: The mask at a moment of the source as a small picture with alpha, valid until the next call. */
import type { PersonFinder } from './recogniser';
import { drop, openVideo, seekTo } from './assets';

export const MASK_RATE = 8;
const WIDTH = 256;

export type Masks = { width: number; height: number; from: number; count: number; data: Uint8Array };

export async function findPerson(finder: PersonFinder, url: string, size: { width: number; height: number }, from: number, to: number, signal: AbortSignal, onProgress: (share: number) => void): Promise<Masks> {
  const video = await openVideo(url);
  const height = Math.max(2, Math.round((WIDTH * size.height) / size.width));
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height });
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const first = Math.floor(from * MASK_RATE);
  const count = Math.max(1, Math.ceil(to * MASK_RATE) - first + 1);
  const data = new Uint8Array(count * WIDTH * height);
  const stop = () => finder.close();
  signal.addEventListener('abort', stop, { once: true });
  try {
    for (let i = 0; i < count; i += 1) {
      signal.throwIfAborted();
      await seekTo(video, Math.min((first + i) / MASK_RATE, video.duration - 0.03));
      ctx.drawImage(video, 0, 0, WIDTH, height);
      data.set(await finder.mask(ctx.getImageData(0, 0, WIDTH, height)), i * WIDTH * height);
      onProgress((i + 1) / count);
    }
  } finally {
    signal.removeEventListener('abort', stop);
    drop(video);
  }
  return { width: WIDTH, height, from: first, count, data };
}

export function packMasks({ width, height, from, count, data }: Masks): Blob {
  return new Blob([new Uint32Array([width, height, from, count]), data as BlobPart]);
}
export async function unpackMasks(blob: Blob): Promise<Masks> {
  const buffer = await blob.arrayBuffer();
  const [width, height, from, count] = new Uint32Array(buffer, 0, 4);
  return { width, height, from, count, data: new Uint8Array(buffer, 16) };
}

let canvas: HTMLCanvasElement | null = null;
export function maskAt(masks: Masks, source: number): HTMLCanvasElement {
  canvas ??= document.createElement('canvas');
  if (canvas.width !== masks.width || canvas.height !== masks.height) [canvas.width, canvas.height] = [masks.width, masks.height];
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = ctx.createImageData(masks.width, masks.height);
  const at = Math.min(masks.count - 1, Math.max(0, source * MASK_RATE - masks.from));
  const [low, share] = [Math.floor(at), at % 1];
  const size = masks.width * masks.height;
  const next = Math.min(masks.count - 1, low + 1);
  for (let i = 0; i < size; i += 1) image.data[i * 4 + 3] = masks.data[low * size + i] * (1 - share) + masks.data[next * size + i] * share;
  ctx.putImageData(image, 0, 0);
  return canvas;
}
