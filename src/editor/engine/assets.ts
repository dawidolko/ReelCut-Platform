/* What a loaded file needs at run time: its address, decoded sound, thumbnails and loudness. */
import { envelope } from '@/lib/silence';
import { newId, type Media } from '@/lib/project';
import type { Sound } from '@/lib/audio';
import type { Masks } from './matte';

export type Asset = {
  url: string;
  blob: Blob;
  image: ImageBitmap | null;
  sound: Sound | null;
  levels: Float32Array | null;
  thumbs: CanvasImageSource[];
  /** Set when the file has sound that is too large to decode here. */
  quiet: boolean;
  /** The sound with the noise taken down, by strength. */
  cleaned: Map<1 | 2 | 3, Sound>;
  /** Where a person is, once that has been worked out. */
  masks: Masks | null;
};

export type Assets = Map<string, Asset>;

const DECODE_LIMIT = 600 * 1024 * 1024;

function event(target: EventTarget, name: string, ms = 8000): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      target.removeEventListener(name, done);
      target.removeEventListener('error', fail);
      resolve();
    };
    const fail = () => {
      clearTimeout(timer);
      target.removeEventListener(name, done);
      reject(new Error('media'));
    };
    const timer = setTimeout(done, ms);
    target.addEventListener(name, done);
    target.addEventListener('error', fail);
  });
}

export async function seekTo(video: HTMLVideoElement, seconds: number): Promise<void> {
  if (Math.abs(video.currentTime - seconds) < 0.001 && video.readyState >= 2) return;
  const seeked = event(video, 'seeked', 4000);
  video.currentTime = seconds;
  await seeked;
}

export async function openVideo(url: string): Promise<HTMLVideoElement> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const ready = event(video, 'loadeddata');
  video.src = url;
  await ready;
  // Recordings made by MediaRecorder report no length until the end has been visited.
  if (!Number.isFinite(video.duration)) {
    const changed = event(video, 'timeupdate');
    video.currentTime = 1e7;
    await changed;
    await seekTo(video, 0);
  }
  return video;
}

async function decode(blob: Blob): Promise<Sound | null> {
  if (blob.size > DECODE_LIMIT) return null;
  try {
    const context = new OfflineAudioContext(2, 1, 48000);
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i));
    return { channels, sampleRate: buffer.sampleRate };
  } catch {
    // No audio track, or a codec only the player understands.
    return null;
  }
}

async function thumbnails(url: string, duration: number): Promise<HTMLCanvasElement[]> {
  const video = await openVideo(url);
  const count = Math.min(60, Math.max(4, Math.ceil(duration * 1.5)));
  const out: HTMLCanvasElement[] = [];
  for (let i = 0; i < count; i += 1) {
    await seekTo(video, ((i + 0.5) / count) * duration);
    const canvas = document.createElement('canvas');
    canvas.height = 96;
    canvas.width = Math.max(1, Math.round((96 * video.videoWidth) / Math.max(1, video.videoHeight)));
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    out.push(canvas);
  }
  drop(video);
  return out;
}

/** A small picture of the middle of a file, for cards and lists. */
export const cover = (asset: Asset | undefined) => asset?.thumbs[Math.floor((asset?.thumbs.length ?? 0) / 2)] ?? null;

/** Reads a file into a media entry and its runtime asset. Throws when the browser cannot open it. */
export async function loadAsset(blob: Blob, name: string, id = newId()): Promise<{ media: Media; asset: Asset }> {
  const url = URL.createObjectURL(blob);
  const base = { id, name, size: blob.size };
  try {
    if (blob.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(name)) {
      const image = await createImageBitmap(blob);
      return { media: { ...base, kind: 'image', duration: 0, width: image.width, height: image.height }, asset: { url, blob, image, sound: null, levels: null, thumbs: [image], quiet: false, cleaned: new Map(), masks: null } };
    }
    const sound = await decode(blob);
    const levels = sound ? envelope(sound.channels[0], sound.sampleRate) : null;
    const asset = { url, blob, image: null, sound, levels, quiet: !sound && blob.size > DECODE_LIMIT, cleaned: new Map(), masks: null };
    const video = blob.type.startsWith('audio/') ? null : await openVideo(url).catch(() => null);
    if (!video?.videoWidth) {
      if (!sound) throw new Error('media');
      return { media: { ...base, kind: 'audio', duration: sound.channels[0].length / sound.sampleRate, width: 0, height: 0 }, asset: { ...asset, thumbs: [] } };
    }
    const { duration, videoWidth: width, videoHeight: height } = video;
    if (!Number.isFinite(duration)) throw new Error('media');
    drop(video);
    return { media: { ...base, kind: 'video', duration, width, height }, asset: { ...asset, thumbs: await thumbnails(url, duration) } };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function drop(video: HTMLVideoElement): void {
  video.pause();
  video.removeAttribute('src');
  video.load();
}

export function release(assets: Assets): void {
  for (const asset of assets.values()) URL.revokeObjectURL(asset.url);
  assets.clear();
}
