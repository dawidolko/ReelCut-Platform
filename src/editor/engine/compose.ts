/* The compositor: draws one moment of the project. Preview, file, GIF and still all come from here. */
import { drawSticker, drawText, FONTS, layoutText, stickerSize, type Frame } from '@/lib/draw-text';
import { needsShader } from '@/lib/grade';
import { clipBox, EASES, sourceAt, valueAt, type Box } from '@/lib/motion';
import { clamp, type Clip, type Matte, type Project, type Track } from '@/lib/project';
import { endOf } from '@/lib/timeline';
import type { Grader } from './gl';
import { maskAt, type Masks } from './matte';

export type Picture = { image: HTMLVideoElement | HTMLImageElement | ImageBitmap; width: number; height: number; masks?: Masks | null };
export type Pick = (clip: Clip) => Picture | null;

const FACES = Object.values(FONTS).map(({ family, weight }) => `${weight} 40px ${family.split(',')[0]}`);
/** Loads the faces text can be drawn with: a canvas does not wait for them the way a page does. */
export async function loadFonts(): Promise<void> {
  await Promise.all([...FACES, `700 40px ${FONTS.grotesk.family}`].map((face) => document.fonts.load(face, 'Aąż').catch(() => undefined)));
}

export function shown(project: Project, track: Track): boolean {
  if (track.kind === 'music' || track.kind === 'voice' || track.hidden) return false;
  const solo = project.tracks.some((t) => t.solo && (t.kind === 'video' || t.kind === 'overlay' || t.kind === 'text'));
  return !solo || track.solo;
}

export type Layer = { clip: Clip; before: Clip | null; share: number };

/** Visible clips from the bottom up. During a transition the earlier clip is still there, underneath. */
export function layersAt(project: Project, time: number): Layer[] {
  const out: Layer[] = [];
  for (const track of project.tracks) {
    if (!shown(project, track)) continue;
    const clip = project.clips.find((c) => c.trackId === track.id && c.enabled && time >= c.start - 1e-6 && time < endOf(c) - 1e-6);
    if (!clip) continue;
    const { kind, length } = clip.transition;
    const share = kind === 'cut' ? 1 : clamp((time - clip.start) / Math.min(length, clip.length), 0, 1);
    const before = share < 1 ? project.clips.find((c) => c.trackId === track.id && c.enabled && Math.abs(endOf(c) - clip.start) < 0.05) : undefined;
    out.push({ clip, before: before ?? null, share });
  }
  return out;
}

export function naturalSize(clip: Clip, frame: Frame, media?: { width: number; height: number }): Frame {
  if (clip.text) return layoutText(clip.text, frame);
  if (clip.sticker) return stickerSize(clip.sticker, frame);
  return media && media.width ? media : frame;
}

export function boxOf(project: Project, clip: Clip, time: number, frame: Frame): Box {
  return clipBox(clip, time - clip.start, frame, naturalSize(clip, frame, project.media.find((m) => m.id === clip.mediaId)));
}

let cut: CanvasRenderingContext2D | null = null;
/** The person alone, or the person sharp in front of a blurred room. Returns a canvas valid until the next call. */
function cutPerson(image: CanvasImageSource, width: number, height: number, masks: Masks, matte: Matte, source: number): HTMLCanvasElement {
  cut ??= document.createElement('canvas').getContext('2d')!;
  const { canvas } = cut;
  const shrink = Math.min(1, 1280 / Math.max(width, height));
  const [w, h] = [Math.round(width * shrink), Math.round(height * shrink)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  cut.globalCompositeOperation = 'copy';
  cut.drawImage(maskAt(masks, source), 0, 0, w, h);
  cut.globalCompositeOperation = 'source-in';
  cut.drawImage(image, 0, 0, w, h);
  if (matte.mode === 'blur') {
    // Drawn small and large again: a blur that also works where canvas filters are missing.
    const small = 1 / (2 + matte.amount * 26);
    room ??= document.createElement('canvas').getContext('2d')!;
    room.canvas.width = Math.max(2, Math.round(w * small));
    room.canvas.height = Math.max(2, Math.round(h * small));
    room.drawImage(image, 0, 0, room.canvas.width, room.canvas.height);
    cut.globalCompositeOperation = 'destination-over';
    cut.imageSmoothingQuality = 'high';
    cut.drawImage(room.canvas, 0, 0, w, h);
  }
  cut.globalCompositeOperation = 'source-over';
  return canvas;
}
let room: CanvasRenderingContext2D | null = null;

function drawClip(ctx: CanvasRenderingContext2D, project: Project, clip: Clip, time: number, frame: Frame, pick: Pick, grader: Grader | null) {
  const t = time - clip.start;
  const box = boxOf(project, clip, time, frame);
  ctx.save();
  ctx.globalAlpha *= clamp(valueAt(clip, 'opacity', t), 0, 1);
  ctx.translate(box.x, box.y);
  ctx.rotate((box.rotation * Math.PI) / 180);
  if (clip.kind === 'text' || clip.kind === 'sticker') {
    const scale = valueAt(clip, 'scale', t);
    ctx.scale(scale, scale);
    if (clip.text) drawText(ctx, clip.text, t, clip.length, frame, clip.cues);
    else if (clip.sticker) drawSticker(ctx, clip.sticker, clip.chroma?.color ?? '#ff5a4f', t, clip.length, frame);
  } else {
    const picture = pick(clip);
    if (picture) {
      let { image }: { image: CanvasImageSource } = picture;
      let { width, height } = picture;
      if (grader && needsShader(clip)) {
        image = grader.run(picture.image, width, height, clip);
        if (image instanceof HTMLCanvasElement) ({ width, height } = image);
      }
      if (clip.matte && picture.masks) {
        image = cutPerson(image, width, height, picture.masks, clip.matte, sourceAt(clip, t));
        ({ width, height } = image as HTMLCanvasElement);
      }
      if (clip.flip) ctx.scale(-1, 1);
      const { l, t: top, r, b } = clip.crop;
      ctx.drawImage(image, l * width, top * height, width * (1 - l - r), height * (1 - top - b), -box.width / 2, -box.height / 2, box.width, box.height);
    }
  }
  ctx.restore();
}

export function compose(ctx: CanvasRenderingContext2D, project: Project, time: number, pick: Pick, grader: Grader | null): void {
  const { width, height } = ctx.canvas;
  const frame = { width, height };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = project.format.background;
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  for (const { clip, before, share } of layersAt(project, time)) {
    const draw = (which: Clip) => drawClip(ctx, project, which, time, frame, pick, grader);
    if (share >= 1) {
      draw(clip);
      continue;
    }
    const p = EASES.inOut(share);
    const { kind } = clip.transition;
    const under = (change: () => void) => {
      if (!before) return;
      ctx.save();
      change();
      draw(before);
      ctx.restore();
    };
    ctx.save();
    if (kind === 'dissolve') {
      under(() => undefined);
      ctx.globalAlpha = share;
    } else if (kind === 'dip') {
      if (share < 0.5) under(() => (ctx.globalAlpha = 1 - share * 2));
      ctx.globalAlpha = Math.max(0, share * 2 - 1);
    } else if (kind === 'slide') {
      under(() => ctx.translate(-p * width, 0));
      ctx.translate((1 - p) * width, 0);
    } else if (kind === 'zoom') {
      const grow = (s: number) => {
        ctx.translate(width / 2, height / 2);
        ctx.scale(s, s);
        ctx.translate(-width / 2, -height / 2);
      };
      under(() => (grow(1 + p * 1.4), (ctx.globalAlpha = 1 - p)));
      grow(0.75 + 0.25 * p);
      ctx.globalAlpha = p;
    } else {
      under(() => undefined);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(p * width * 1.15, 0);
      ctx.lineTo(p * width * 1.15 - width * 0.15, height);
      ctx.lineTo(0, height);
      ctx.clip();
    }
    draw(clip);
    ctx.restore();
  }
}
