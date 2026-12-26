/* Turns the project into files: MP4, WebM, GIF, single frames and sound only.
   Reel: Players of its own, so the preview is never disturbed. They are opened when needed and closed when
   passed.
   busy: Without WebCodecs the picture is recorded in real time. Frames that are late are skipped. */
import { bitrateFor, CODEC_SHARE, type Quality, type VideoFormat } from '@/lib/codecs';
import { sourceAt } from '@/lib/motion';
import { frameSize, type Clip, type Project } from '@/lib/project';
import { totalLength } from '@/lib/timeline';
import { wavBytes } from '@/lib/wav';
import { cleanAll } from './clean';
import { drop, openVideo, seekTo, type Assets } from './assets';
import { compose, layersAt, loadFonts, type Picture } from './compose';
import { Grader } from './gl';
import { aacSupported, supportFor, writeM4a, writeVideo } from './mp4';
import { record } from './record';
import { RATE, renderSound } from './sound';

export const GIF_LIMIT = 30;

export type Order =
  | { kind: 'mp4' | 'webm'; codec: VideoFormat; quality: Quality; maxMegabytes: number }
  | { kind: 'gif'; width: number; fps: number }
  | { kind: 'png'; time: number }
  | { kind: 'sound'; codec: 'wav' | 'm4a' };

export type Exported = { blob: Blob; extension: string; width: number; height: number; seconds: number; codec: string };
type Run = { signal: AbortSignal; onProgress: (share: number) => void };

export function rangeOf(project: Project): { from: number; to: number } {
  const total = totalLength(project);
  const from = Math.min(project.range?.from ?? 0, total);
  const to = Math.min(project.range?.to ?? total, total);
  return to - from > 0.05 ? { from, to } : { from: 0, to: total };
}

export function videoBitrate(project: Project, order: Extract<Order, { kind: 'mp4' | 'webm' }>): number {
  const { width, height } = frameSize(project);
  const { from, to } = rangeOf(project);
  return bitrateFor(width, height, project.format.fps, order.quality, to - from, order.maxMegabytes, CODEC_SHARE[order.codec]);
}

class Reel {
  private open = new Map<string, HTMLVideoElement>();
  private grader = new Grader();
  constructor(private project: Project, private assets: Assets) {}

  async draw(ctx: CanvasRenderingContext2D, time: number): Promise<void> {
    const wanted = layersAt(this.project, time).flatMap(({ clip, before }) => (before ? [clip, before] : [clip])).filter((c) => c.kind === 'video' && c.mediaId);
    for (const [id, video] of this.open) {
      if (wanted.some((c) => c.id === id)) continue;
      drop(video);
      this.open.delete(id);
    }
    await Promise.all(wanted.map(async (clip) => {
      const asset = this.assets.get(clip.mediaId!);
      if (!asset) return;
      let video = this.open.get(clip.id);
      if (!video) this.open.set(clip.id, (video = await openVideo(asset.url)));
      await seekTo(video, Math.min(Math.max(0, sourceAt(clip, time - clip.start)), video.duration - 0.02));
    }));
    compose(ctx, this.project, time, this.picture, this.grader);
  }

  picture = (clip: Clip): Picture | null => {
    const image = clip.mediaId ? this.assets.get(clip.mediaId)?.image : null;
    if (image) return { image, width: image.width, height: image.height };
    const video = this.open.get(clip.id);
    return video ? { image: video, width: video.videoWidth, height: video.videoHeight, masks: this.assets.get(clip.mediaId!)?.masks } : null;
  };

  close() {
    for (const video of this.open.values()) drop(video);
    this.open.clear();
  }
}

function surface(width: number, height: number, readable = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: readable });
  if (!ctx) throw new Error('unsupported');
  return { canvas, ctx };
}

export async function runExport(project: Project, assets: Assets, order: Order, { signal, onProgress }: Run): Promise<Exported> {
  const { from, to } = rangeOf(project);
  const seconds = to - from;
  if (order.kind !== 'png' && seconds <= 0) throw new Error('empty');
  await loadFonts();
  if (order.kind !== 'png' && order.kind !== 'gif') await cleanAll(project, assets);
  if (order.kind === 'sound') {
    const sound = await renderSound(project, assets, from, to);
    onProgress(0.6);
    const m4a = order.codec === 'm4a' && (await aacSupported());
    const blob = m4a ? await writeM4a(sound) : new Blob([wavBytes(sound, RATE)], { type: 'audio/wav' });
    return { blob, extension: m4a ? 'm4a' : 'wav', width: 0, height: 0, seconds, codec: m4a ? 'AAC' : 'WAV' };
  }
  const full = frameSize(project);
  const reel = new Reel(project, assets);
  try {
    if (order.kind === 'png') {
      const { canvas, ctx } = surface(full.width, full.height);
      await reel.draw(ctx, order.time);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('unsupported'))), 'image/png'));
      return { blob, extension: 'png', ...full, seconds: 0, codec: 'PNG' };
    }
    if (order.kind === 'gif') return await writeGif(reel, from, Math.min(GIF_LIMIT, seconds), order, full, { signal, onProgress });

    const { width, height } = full;
    const { fps } = project.format;
    const bitrate = videoBitrate(project, order);
    const sound = await renderSound(project, assets, from, to);
    signal.throwIfAborted();
    const { canvas, ctx } = surface(width, height);
    const support = await supportFor(order.codec, order.kind, width, height, fps, bitrate);
    if (support) {
      const blob = await writeVideo({
        container: order.kind, width, height, fps, bitrate, frames: Math.max(1, Math.round(seconds * fps)), canvas, sound, support, signal, onProgress,
        draw: (index) => reel.draw(ctx, Math.min(to - 0.001, from + index / fps)),
      });
      return { blob, extension: order.kind, width, height, seconds, codec: `${support.video.label} + ${support.audio.label}` };
    }
    let busy = false;
    const blob = await record({
      canvas, fps, bitrate, seconds, sound, signal, onProgress,
      draw: (time) => {
        if (busy) return;
        busy = true;
        void reel.draw(ctx, from + time).finally(() => (busy = false));
      },
    });
    return { blob, extension: blob.type === 'video/mp4' ? 'mp4' : 'webm', width, height, seconds, codec: 'MediaRecorder' };
  } finally {
    reel.close();
  }
}

async function writeGif(reel: Reel, from: number, seconds: number, order: { width: number; fps: number }, full: { width: number; height: number }, { signal, onProgress }: Run): Promise<Exported> {
  const width = Math.min(order.width, full.width);
  const height = Math.max(2, Math.round((width * full.height) / full.width));
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const { ctx } = surface(width, height, true);
  const gif = GIFEncoder();
  const frames = Math.max(1, Math.round(seconds * order.fps));
  for (let index = 0; index < frames; index += 1) {
    signal.throwIfAborted();
    await reel.draw(ctx, from + index / order.fps);
    const { data } = ctx.getImageData(0, 0, width, height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: Math.round(1000 / order.fps) });
    onProgress(index / frames);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  gif.finish();
  return { blob: new Blob([gif.bytes() as BlobPart], { type: 'image/gif' }), extension: 'gif', width, height, seconds, codec: 'GIF' };
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
