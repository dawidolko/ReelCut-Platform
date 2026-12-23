'use client';

/* Small live pictures for the panels: text styles, stickers, looks and files, all drawn by the real engine. */
import { useEffect, useRef } from 'react';
import { drawSticker, drawText, layoutText } from '@/lib/draw-text';
import type { Clip, StickerId, TextProps } from '@/lib/project';
import { cover, type Asset } from './engine/assets';
import { loadFonts } from './engine/compose';
import type { Grader } from './engine/gl';

function useCanvas(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, key: string, width: number, height: number) {
  const node = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    void loadFonts().then(() => {
      const ctx = node.current?.getContext('2d');
      if (!alive || !ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width * 2, height * 2);
      ctx.scale(2, 2);
      draw(ctx, width, height);
    });
    return () => {
      alive = false;
    };
    // The key names everything the drawing depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, width, height]);
  return <canvas ref={node} width={width * 2} height={height * 2} aria-hidden="true" />;
}

/** A style as it will look. Captions keep their sizes relative to each other and stop on the second word. */
export function TextPreview({ props, caption }: { props: TextProps; caption?: boolean }) {
  return useCanvas((ctx, w, h) => {
    const frame = { width: w, height: h };
    ctx.translate(w / 2, h / 2);
    const size = caption ? 0.16 + Math.min(0.2, props.size) * 1.3 : 0.36;
    const shown: TextProps = { ...props, size, wide: 0.94, motionIn: 'none', motionOut: 'none' };
    const box = layoutText(shown, frame);
    const fit = Math.min(1, (w * 0.94) / box.width, (h * 0.92) / box.height);
    ctx.scale(fit, fit);
    drawText(ctx, shown, props.words === 'none' ? 1 : 1.5, 3, frame);
  }, JSON.stringify(props) + caption, 128, 72);
}

export function StickerPreview({ id, color }: { id: StickerId; color: string }) {
  return useCanvas((ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    if (id !== 'progress') ctx.scale(2.6, 2.6);
    drawSticker(ctx, id, color, 1.2, 3, { width: w, height: h });
  }, id + color, 72, 60);
}

function fill(ctx: CanvasRenderingContext2D, image: CanvasImageSource, iw: number, ih: number, w: number, h: number) {
  const s = Math.max(w / iw, h / ih);
  ctx.drawImage(image, w / 2 - (iw * s) / 2, h / 2 - (ih * s) / 2, iw * s, ih * s);
}

export function LookPreview({ look, clip, asset, grader }: { look: string; clip: Clip; asset?: Asset; grader: Grader | null }) {
  const image = cover(asset) as HTMLCanvasElement | null;
  return useCanvas((ctx, w, h) => {
    if (!image) return;
    const out = grader?.works ? grader.run(image, image.width, image.height, { grade: clip.grade, look, lookMix: 1, chroma: null }) : image;
    fill(ctx, out, image.width, image.height, w, h);
  }, `${look}${clip.id}${JSON.stringify(clip.grade)}${image?.width}`, 128, 72);
}

export function MediaPreview({ asset }: { asset?: Asset }) {
  const image = cover(asset) as HTMLCanvasElement | null;
  return useCanvas((ctx, w, h) => {
    if (image) return fill(ctx, image, image.width, image.height, w, h);
    if (!asset?.levels) return;
    ctx.fillStyle = '#4c8dff';
    for (let x = 6; x < w - 6; x += 4) {
      const v = asset.levels[Math.floor((x / w) * asset.levels.length)] ?? 0;
      const tall = Math.max(2, Math.min(h * 0.8, v * h * 3));
      ctx.fillRect(x, h / 2 - tall / 2, 2.5, tall);
    }
  }, `${asset?.url}${image?.width}`, 128, 72);
}
