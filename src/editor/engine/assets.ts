/* What a loaded file needs at run time: players, decoded sound, thumbnails and loudness. */
import { envelope } from '@/lib/silence';
import { newId, type Media } from '@/lib/project';
import type { Sound } from '@/lib/audio';

export type Asset = {
  url: string;
  /* Two players per file, so a crossfade or the next cut of the same recording can be ready. */
  videos: HTMLVideoElement[];
  sound: Sound | null;
  levels: Float32Array | null;
  thumbs: HTMLCanvasElement[];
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
  const count = Math.min(40, Math.max(4, Math.ceil(duration)));
  const out: HTMLCanvasElement[] = [];
  for (let i = 0; i < count; i += 1) {
    await seekTo(video, ((i + 0.5) / count) * duration);
    const canvas = document.createElement('canvas');
    canvas.height = 72;
    canvas.width = Math.max(1, Math.round((72 * video.videoWidth) / Math.max(1, video.videoHeight)));
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    out.push(canvas);
  }
  video.removeAttribute('src');
  video.load();
  return out;
}

/** Reads a file into a media entry and its runtime asset. Throws when the browser cannot play it. */
export async function loadAsset(blob: Blob, name: string, id = newId()): Promise<{ media: Media; asset: Asset }> {
  const url = URL.createObjectURL(blob);
  const audioOnly = blob.type.startsWith('audio/');
  try {
    const sound = await decode(blob);
    const levels = sound ? envelope(sound.channels[0], sound.sampleRate) : null;
    if (audioOnly) {
      if (!sound) throw new Error('media');
      const duration = sound.channels[0].length / sound.sampleRate;
      return { media: { id, name, kind: 'audio', size: blob.size, duration, width: 0, height: 0 }, asset: { url, videos: [], sound, levels, thumbs: [] } };
    }
    const videos = [await openVideo(url), await openVideo(url)];
    const { duration, videoWidth: width, videoHeight: height } = videos[0];
    if (!width || !Number.isFinite(duration)) throw new Error('media');
    const thumbs = await thumbnails(url, duration);
    return { media: { id, name, kind: 'video', size: blob.size, duration, width, height }, asset: { url, videos, sound, levels, thumbs } };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function release(assets: Assets): void {
  for (const asset of assets.values()) {
    for (const video of asset.videos) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    URL.revokeObjectURL(asset.url);
  }
  assets.clear();
}
