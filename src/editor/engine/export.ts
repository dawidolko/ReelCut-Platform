/* Turns the project into files: MP4 (or WebM), GIF and single frames. */
import { mixDown, type Sound } from '@/lib/audio';
import { bitrateFor, type Quality } from '@/lib/codecs';
import { outputSize } from '@/lib/crop';
import type { Project } from '@/lib/project';
import { frameAt, layout, totalLength } from '@/lib/timeline';
import { openVideo, seekTo, type Assets } from './assets';
import { compose, loadCaptionFonts, videoPicker } from './compose';
import { mp4Support, writeMp4, RATE } from './mp4';
import { record } from './record';
import { Player } from './player';

export const GIF_LIMIT = 30;

export type Exported = { blob: Blob; extension: 'mp4' | 'webm' | 'gif' | 'png'; width: number; height: number; seconds: number; codec: string };

export function projectSize(project: Project) {
  const first = layout(project.pieces)[0]?.piece.mediaId;
  const media = project.media.find((m) => m.id === first) ?? project.media.find((m) => m.kind === 'video');
  return outputSize(project.format, media?.width ?? 1280, media?.height ?? 720);
}

/* Export works on its own players, so the preview is never disturbed. */
async function ownPlayers(project: Project, assets: Assets): Promise<Assets> {
  const out: Assets = new Map();
  for (const id of new Set(project.pieces.filter((p) => p.enabled).map((p) => p.mediaId))) {
    const asset = assets.get(id);
    if (asset) out.set(id, { ...asset, videos: [await openVideo(asset.url), await openVideo(asset.url)] });
  }
  return out;
}

function drop(assets: Assets) {
  for (const asset of assets.values()) {
    for (const video of asset.videos) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  }
}

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('unsupported');
  return { canvas, ctx };
}

/** Seeks every visible layer to the exact moment, then draws it. */
function stepper(project: Project, players: Assets, ctx: CanvasRenderingContext2D) {
  const segments = layout(project.pieces);
  const pick = videoPicker(players, segments);
  return async (time: number) => {
    for (const layer of frameAt(segments, time).layers) {
      const video = pick(layer);
      if (video) await seekTo(video, layer.sourceTime);
    }
    compose(ctx, project, segments, time, pick);
  };
}

export async function exportVideo(
  project: Project,
  assets: Assets,
  options: { quality: Quality; maxMegabytes: number; signal: AbortSignal; onProgress: (share: number) => void },
): Promise<Exported> {
  const segments = layout(project.pieces);
  const seconds = totalLength(segments);
  if (!seconds) throw new Error('empty');
  const { width, height } = projectSize(project);
  const { fps } = project.format;
  const bitrate = bitrateFor(width, height, fps, options.quality, seconds, options.maxMegabytes);
  await loadCaptionFonts();

  const sounds = new Map<string, Sound>();
  for (const [id, asset] of assets) if (asset.sound) sounds.set(id, asset.sound);
  const sound = mixDown(project.pieces, sounds, project.music, project.adjust, RATE);

  const { canvas, ctx } = surface(width, height);
  const players = await ownPlayers(project, assets);
  try {
    const support = await mp4Support(width, height, fps, bitrate);
    if (support) {
      const step = stepper(project, players, ctx);
      const frames = Math.max(1, Math.round(seconds * fps));
      const blob = await writeMp4({
        width, height, fps, bitrate, frames, canvas, sound, support,
        draw: (index) => step(Math.min(seconds - 0.001, index / fps)),
        signal: options.signal,
        onProgress: options.onProgress,
      });
      return { blob, extension: 'mp4', width, height, seconds, codec: `${support.video.label} + ${support.audio.label}` };
    }
    const player = new Player();
    const pick = videoPicker(players, segments);
    const blob = await record({
      canvas, fps, bitrate, seconds, sound,
      draw: (time) => {
        player.sync(project, segments, players, time, true, true);
        compose(ctx, project, segments, time, pick);
      },
      signal: options.signal,
      onProgress: options.onProgress,
    });
    return { blob, extension: blob.type === 'video/mp4' ? 'mp4' : 'webm', width, height, seconds, codec: 'MediaRecorder' };
  } finally {
    drop(players);
  }
}

export async function exportGif(
  project: Project,
  assets: Assets,
  options: { width: number; fps: number; signal: AbortSignal; onProgress: (share: number) => void },
): Promise<Exported> {
  const seconds = Math.min(GIF_LIMIT, totalLength(layout(project.pieces)));
  if (!seconds) throw new Error('empty');
  const full = projectSize(project);
  const width = options.width;
  const height = Math.max(2, Math.round((width * full.height) / full.width));
  await loadCaptionFonts();
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const { ctx } = surface(width, height);
  const players = await ownPlayers(project, assets);
  try {
    const step = stepper(project, players, ctx);
    const gif = GIFEncoder();
    const frames = Math.max(1, Math.round(seconds * options.fps));
    for (let index = 0; index < frames; index += 1) {
      options.signal.throwIfAborted();
      await step(index / options.fps);
      const { data } = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: Math.round(1000 / options.fps) });
      options.onProgress(index / frames);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    gif.finish();
    return { blob: new Blob([gif.bytes() as BlobPart], { type: 'image/gif' }), extension: 'gif', width, height, seconds, codec: 'GIF' };
  } finally {
    drop(players);
  }
}

export async function exportFrame(project: Project, assets: Assets, time: number): Promise<Exported> {
  const { width, height } = projectSize(project);
  await loadCaptionFonts();
  const { canvas, ctx } = surface(width, height);
  const players = await ownPlayers(project, assets);
  try {
    await stepper(project, players, ctx)(time);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('unsupported'))), 'image/png'));
    return { blob, extension: 'png', width, height, seconds: 0, codec: 'PNG' };
  } finally {
    drop(players);
  }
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
