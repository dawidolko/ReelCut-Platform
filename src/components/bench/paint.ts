/* Shared drawing for the bench demos: the framed source, the phone output and the sample's sound. */
import { envelope, WINDOW } from '@/lib/silence';
import { sourceRect } from '@/lib/crop';
import { drawScene, riderX, speechSamples, SAMPLE_HEIGHT, SAMPLE_WIDTH } from '@/lib/scene';
import { drawCaption } from '@/lib/draw-captions';
import type { Caption, CaptionLook, Locale } from '@/lib/project';

const RATE = 8000;
const sounds = new Map<Locale, { samples: Float32Array; levels: Float32Array; step: number }>();

export function sampleSound(locale: Locale) {
  let sound = sounds.get(locale);
  if (!sound) {
    const samples = speechSamples(RATE, locale);
    sound = { samples, levels: envelope(samples, RATE), step: WINDOW };
    sounds.set(locale, sound);
  }
  return { ...sound, rate: RATE };
}

export function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** The source picture with everything outside the output frame dimmed. Returns the frame on screen. */
export function framedSource(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, time: number, centre: number) {
  ctx.save();
  rounded(ctx, x, y, w, h, 10);
  ctx.clip();
  ctx.translate(x, y);
  drawScene(ctx, w, h, time);
  const fw = (h * 9) / 16;
  const fx = Math.min(w - fw, Math.max(0, centre * w - fw / 2));
  ctx.fillStyle = 'rgba(11,8,6,0.62)';
  ctx.fillRect(0, 0, fx, h);
  ctx.fillRect(fx + fw, 0, w - fx - fw, h);
  ctx.strokeStyle = '#ffb224';
  ctx.lineWidth = 2;
  ctx.strokeRect(fx + 1, 1, fw - 2, h - 2);
  // Corner handles, as on a viewfinder.
  ctx.lineWidth = 5;
  for (const [cx, cy, dx, dy] of [
    [fx, 0, 1, 1],
    [fx + fw, 0, -1, 1],
    [fx, h, 1, -1],
    [fx + fw, h, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 2.5, cy + dy * 18);
    ctx.lineTo(cx + dx * 2.5, cy + dy * 2.5);
    ctx.lineTo(cx + dx * 18, cy + dy * 2.5);
    ctx.stroke();
  }
  ctx.restore();
  return { x: x + fx, y, w: fw, h };
}

/** The finished vertical picture inside a phone bezel. */
export function phone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  time: number,
  centre: number,
  caption: Caption | null,
  look: CaptionLook,
  captionTime: number,
) {
  const bezel = Math.max(4, w * 0.035);
  ctx.save();
  ctx.fillStyle = '#060403';
  rounded(ctx, x, y, w, h, w * 0.13);
  ctx.fill();
  ctx.strokeStyle = '#7a6248';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const ix = x + bezel;
  const iy = y + bezel;
  const iw = w - bezel * 2;
  const ih = h - bezel * 2;
  rounded(ctx, ix, iy, iw, ih, w * 0.1);
  ctx.clip();
  const rect = sourceRect(SAMPLE_WIDTH, SAMPLE_HEIGHT, iw / ih, { x: centre, y: 0.5, zoom: 1 });
  const scale = ih / rect.sh;
  ctx.translate(ix - rect.sx * scale, iy - rect.sy * scale);
  drawScene(ctx, SAMPLE_WIDTH * scale, SAMPLE_HEIGHT * scale, time);
  ctx.translate(rect.sx * scale, rect.sy * scale);
  if (caption) drawCaption(ctx, caption, look, captionTime, iw, ih);
  ctx.restore();
}

export { riderX };
