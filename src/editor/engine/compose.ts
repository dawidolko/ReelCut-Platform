/* Draws one moment of the finished video. Preview, export, GIF and saved frames all go through here. */
import { captionsAt } from '@/lib/captions';
import { framingAt, sourceRect } from '@/lib/crop';
import { drawCaption } from '@/lib/draw-captions';
import { frameAt, type Layer, type Segment } from '@/lib/timeline';
import type { Project } from '@/lib/project';

export function compose(
  ctx: CanvasRenderingContext2D,
  project: Project,
  segments: Segment[],
  time: number,
  videoFor: (layer: Layer) => HTMLVideoElement | undefined,
): void {
  const { width, height } = ctx.canvas;
  const { brightness, contrast, saturation } = project.adjust;
  const { layers, dark } = frameAt(segments, time);
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  if (brightness !== 1 || contrast !== 1 || saturation !== 1) {
    ctx.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`;
  }
  for (const layer of layers) {
    const video = videoFor(layer);
    if (!video?.videoWidth) continue;
    const rect = sourceRect(video.videoWidth, video.videoHeight, width / height, framingAt(layer.segment.piece.keys, layer.sourceTime));
    ctx.globalAlpha = layer.alpha;
    ctx.drawImage(video, rect.sx, rect.sy, rect.sw, rect.sh, layer.offset * width, 0, width, height);
  }
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  if (dark > 0) {
    ctx.fillStyle = `rgba(0,0,0,${dark})`;
    ctx.fillRect(0, 0, width, height);
  }
  // Captions that share a moment stack upwards instead of printing over each other.
  const lift = (2.6 * project.look.size * Math.min(width, height)) / height;
  captionsAt(project.captions, time).forEach((caption, i) => drawCaption(ctx, caption, { ...project.look, y: project.look.y - i * lift }, time, width, height));
  ctx.restore();
}

export function videoPicker(assets: Map<string, { videos: HTMLVideoElement[] }>, segments: Segment[]) {
  return (layer: Layer) => assets.get(layer.segment.piece.mediaId)?.videos[segments.indexOf(layer.segment) % 2];
}

export function loadCaptionFonts(): Promise<unknown> {
  return Promise.all([
    document.fonts.load('800 40px Bricolage', 'Aąę'),
    document.fonts.load('600 40px Martian', 'Aąę'),
  ]).catch(() => undefined);
}
