/* Text and stickers drawn on a canvas: the same code makes the picture, the exported file and the previews in the panels. */
import { clamp, type Cue, type StickerId, type TextFont, type TextProps } from './project.ts';
import { wordTimes } from './captions.ts';
import { EASES } from './motion.ts';
import { breakRows } from './typography.ts';

export const FONT = 'Schibsted, "Helvetica Neue", Arial, sans-serif';
/** Family, weight and the leading each face needs. */
export const FONTS: Record<TextFont, { family: string; weight: number; leading: number }> = {
  grotesk: { family: FONT, weight: 900, leading: 1.16 },
  narrow: { family: '"ReelCut Narrow", "Arial Narrow", sans-serif', weight: 900, leading: 1.02 },
  serif: { family: '"ReelCut Serif", Georgia, serif', weight: 700, leading: 1.22 },
  slant: { family: '"ReelCut Slant", "Arial Black", sans-serif', weight: 900, leading: 1.12 },
  mono: { family: '"ReelCut Mono", Menlo, monospace', weight: 600, leading: 1.3 },
};
export type Frame = { width: number; height: number };

const weight = (props: TextProps) => (props.font === 'grotesk' && (props.style === 'plain' || props.style === 'lower' || props.style === 'clean') ? 700 : FONTS[props.font].weight);
const face = (props: TextProps, size: number) => `${weight(props)} ${size}px ${FONTS[props.font].family}`;
const px = (props: TextProps, frame: Frame) => props.size * Math.min(frame.width, frame.height);

let scratch: CanvasRenderingContext2D | null = null;
const ruler = () => (scratch ??= document.createElement('canvas').getContext('2d')!);

type Line = { words: string[]; width: number };
export type Layout = { lines: Line[]; size: number; leading: number; space: number; padX: number; padY: number; width: number; height: number };

export function layoutText(props: TextProps, frame: Frame): Layout {
  const ctx = ruler();
  const size = px(props, frame);
  ctx.font = face(props, size);
  // A thick outline eats into the gap between words, so it gets a wider one.
  const space = ctx.measureText(' ').width * (props.style === 'outline' ? 1.7 : props.words === 'none' ? 1 : props.words === 'bar' ? 1.6 : 1.3);
  const lines: Line[] = [];
  for (const row of (props.upper ? props.text.toLocaleUpperCase('pl') : props.text).split('\n')) {
    const words = row.split(/\s+/).filter(Boolean);
    const widths = words.map((word) => ctx.measureText(word).width);
    // One word at a time takes the room of the widest one, so the box does not jump about.
    if (props.words === 'single') lines.push({ words, width: Math.max(0, ...widths) });
    else for (const r of breakRows(words, widths, space, frame.width * props.wide)) lines.push({ words: words.slice(r.from, r.to), width: r.width });
  }
  const boxed = props.style === 'box' || props.style === 'lower' || props.style === 'marker' || props.style === 'soft';
  const padX = size * (boxed ? 0.42 : props.words === 'bar' ? 0.24 : 0.1);
  const padY = size * (boxed ? 0.26 : 0.08);
  const leading = size * FONTS[props.font].leading * (props.words === 'bar' ? 1.12 : 1);
  return { lines, size, leading, space, padX, padY, width: Math.max(size, ...lines.map((l) => l.width)) + padX * 2, height: lines.length * leading + padY * 2 };
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  ctx.fill();
}

/** Black or white, whichever reads better on the colour. */
export function inkOn(hex: string): string {
  const v = Number.parseInt(hex.slice(1), 16);
  return (((v >> 16) & 255) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114) > 150 ? '#14161a' : '#ffffff';
}

/** Draws around (0, 0). `t` counts from the start of the clip, and so do the times of the cues. */
export function drawText(ctx: CanvasRenderingContext2D, props: TextProps, t: number, length: number, frame: Frame, cues: Cue[] | null = null): void {
  const box = layoutText(props, frame);
  const { size } = box;
  const span = Math.min(0.45, length / 3);
  const enter = props.motionIn === 'none' ? 1 : clamp(t / span, 0, 1);
  const leave = props.motionOut === 'none' ? 1 : clamp((length - t) / span, 0, 1);
  const phase = enter < 1 ? enter : leave;
  const kind = enter < 1 ? props.motionIn : props.motionOut;
  const eased = EASES.out(phase);
  ctx.save();
  if (phase < 1) {
    ctx.globalAlpha *= kind === 'pop' ? clamp(phase * 4, 0, 1) : eased;
    if (kind === 'rise') ctx.translate(0, (1 - eased) * size * (enter < 1 ? 0.9 : -0.9));
    if (kind === 'slide') ctx.translate((1 - eased) * size * (enter < 1 ? -3 : 3), 0);
    if (kind === 'pop') {
      const s = Math.max(0.01, enter < 1 ? 1 + Math.sin(phase * Math.PI) * 0.14 - (1 - phase) ** 3 : eased);
      ctx.scale(s, s);
    }
    if (kind === 'blur' && 'filter' in ctx) ctx.filter = `blur(${((1 - eased) * size) / 5}px)`;
  }
  const { style } = props;
  const plated = style === 'marker' || style === 'box';
  const ink = plated ? inkOn(props.accent) : props.color;
  const left = -box.width / 2;
  const top = -box.height / 2;
  if (style === 'box' || style === 'soft') {
    ctx.fillStyle = style === 'box' ? props.accent : 'rgba(12,14,17,.62)';
    round(ctx, left, top, box.width, box.height, size * 0.24);
  }
  if (style === 'lower') {
    ctx.fillStyle = 'rgba(17,19,23,.82)';
    round(ctx, left, top, box.width, box.height, size * 0.1);
    ctx.fillStyle = props.accent;
    ctx.fillRect(left, top, size * 0.14, box.height * clamp(phase * 1.4, 0, 1));
  }
  ctx.font = face(props, size);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  const count = box.lines.reduce((sum, line) => sum + line.words.length, 0);
  const own = cues && cues.length === count ? cues : null;
  const times = own ? own.map((c) => ({ start: c.t, end: c.t + c.d })) : props.words === 'none' ? [] : wordTimes({ start: 0, end: Math.max(0.2, length - (props.motionOut === 'none' ? 0 : span)), text: props.text });
  // The spoken word, or the last one spoken: between two words the mark stays where it was.
  const current = times.reduce((last, time, i) => (t >= time.start - 0.02 ? i : last), -1);

  /** One word at a place, in the finish of the style. */
  const write = (word: string, x: number, y: number, color: string) => {
    ctx.save();
    if (style === 'outline' || style === 'title') {
      ctx.lineWidth = size * (style === 'outline' ? 0.2 : 0.06);
      ctx.strokeStyle = style === 'outline' ? '#0b0c0e' : 'rgba(11,12,14,.35)';
      ctx.strokeText(word, x, y);
    }
    if (style === 'shadow' || style === 'plain' || style === 'title' || style === 'clean') {
      ctx.shadowColor = `rgba(0,0,0,${style === 'shadow' ? 0.85 : style === 'clean' ? 0.7 : 0.45})`;
      ctx.shadowBlur = size * (style === 'shadow' ? 0.32 : style === 'clean' ? 0.1 : 0.14);
      ctx.shadowOffsetY = size * (style === 'clean' ? 0.03 : 0.05);
    }
    ctx.fillStyle = color;
    if (style === 'neon') {
      ctx.shadowColor = props.accent;
      ctx.shadowBlur = size * 0.55;
      ctx.fillText(word, x, y);
    }
    ctx.fillText(word, x, y);
    ctx.restore();
  };
  const grow = (x: number, y: number, s: number) => {
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.translate(-x, -y);
  };

  let index = 0;
  box.lines.forEach((line, row) => {
    const room = box.width - box.padX * 2 - line.width;
    let x = left + box.padX + (props.align === 'left' ? 0 : props.align === 'right' ? room : room / 2);
    const y = top + box.padY + box.leading * (row + 0.5) + size * 0.03;
    if (style === 'marker' && line.words.length && props.words !== 'single') {
      ctx.fillStyle = props.accent;
      round(ctx, x - box.padX, y - box.leading * 0.54, line.width + box.padX * 2, box.leading * 1.04, size * 0.12);
    }
    for (const word of line.words) {
      const i = index;
      const time = times[i];
      const accent = own?.[i].accent;
      index += 1;
      const width = ctx.measureText(word).width;
      const base = accent ? (plated ? props.color : props.accent) : ink;
      if (props.words === 'single') {
        if (i !== Math.max(0, current)) continue;
        const middle = left + box.width / 2;
        ctx.save();
        if (style === 'marker') {
          ctx.fillStyle = props.accent;
          round(ctx, middle - width / 2 - box.padX, y - box.leading * 0.54, width + box.padX * 2, box.leading * 1.04, size * 0.12);
        }
        const since = clamp((t - (time?.start ?? 0)) / 0.12, 0, 1);
        grow(middle, y, 0.82 + 0.18 * EASES.out(since));
        write(word, middle - width / 2, y, base);
        ctx.restore();
        continue;
      }
      ctx.save();
      const since = time ? t - time.start : Infinity;
      const live = Boolean(time) && i === current && t < time.end + 0.12;
      const mark = plated ? props.color : props.accent;
      if (!time || props.words === 'none') write(word, x, y, base);
      else if (props.words === 'type') {
        const letters = Math.ceil(clamp(since / Math.max(0.05, time.end - time.start), 0, 1) * word.length);
        if (letters) write(word.slice(0, letters), x, y, base);
      } else if (props.words === 'appear' || props.words === 'pop') {
        if (since >= 0) {
          const p = clamp(since / (props.words === 'pop' ? 0.24 : 0.18), 0, 1);
          ctx.globalAlpha *= clamp(p * 3, 0, 1);
          grow(x + width / 2, y, props.words === 'pop' ? 1 + Math.sin(p * Math.PI) * 0.22 - (1 - p) ** 3 * 0.5 : 0.7 + 0.3 * EASES.out(p));
          write(word, x, y, props.words === 'pop' && live ? mark : base);
        }
      } else if (props.words === 'bar') {
        if (live) {
          const p = EASES.out(clamp(since / 0.1, 0, 1));
          ctx.fillStyle = props.accent;
          const pad = size * 0.2 * p;
          round(ctx, x - pad, y - size * 0.56, width + pad * 2, size * 1.08, size * 0.16);
          ctx.fillStyle = inkOn(props.accent);
          ctx.fillText(word, x, y);
        } else write(word, x, y, base);
      } else if (props.words === 'fill') {
        write(word, x, y, base);
        const share = clamp(since / Math.max(0.05, time.end - time.start), 0, 1);
        if (share > 0) {
          ctx.beginPath();
          ctx.rect(x - size * 0.2, y - box.leading, width * share + size * (share < 1 ? 0.2 : 0.4), box.leading * 2);
          ctx.clip();
          ctx.fillStyle = mark;
          ctx.fillText(word, x, y);
        }
      } else if (props.words === 'underline') {
        write(word, x, y, base);
        if (since >= 0) {
          const p = EASES.out(clamp(since / Math.max(0.08, time.end - time.start), 0, 1));
          ctx.globalAlpha *= live ? 1 : clamp(1 - (t - time.end) / 0.3, 0, 1);
          ctx.fillStyle = props.accent;
          round(ctx, x, y + size * 0.42, width * p, size * 0.1, size * 0.05);
        }
      } else if (props.words === 'dim') {
        ctx.globalAlpha *= since >= 0 ? 1 : 0.38;
        write(word, x, y, base);
      } else {
        if (live) grow(x + width / 2, y, 1 + 0.07 * EASES.out(clamp(since / 0.08, 0, 1)));
        write(word, x, y, live ? mark : base);
      }
      ctx.restore();
      x += width + box.space;
    }
  });
  ctx.restore();
}

export const STICKERS: StickerId[] = ['arrow', 'ring', 'underline', 'star', 'heart', 'bubble', 'check', 'cross', 'burst', 'progress'];

/** Natural sticker size for a frame. */
export function stickerSize(id: StickerId, frame: Frame): Frame {
  const side = Math.min(frame.width, frame.height) * 0.24;
  if (id === 'progress') return { width: frame.width * 0.84, height: side * 0.09 };
  return { width: side, height: id === 'underline' ? side * 0.22 : side };
}

export function drawSticker(ctx: CanvasRenderingContext2D, id: StickerId, color: string, t: number, length: number, frame: Frame): void {
  const { width: w, height: h } = stickerSize(id, frame);
  const drawn = EASES.out(clamp(t / 0.45, 0, 1));
  const alpha = clamp((length - t) / 0.2, 0, 1);
  const s = w / 100;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (id === 'progress') {
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    round(ctx, -w / 2, -h / 2, w, h, h);
    ctx.fillStyle = color;
    round(ctx, -w / 2, -h / 2, Math.max(h, w * clamp(t / length, 0, 1)), h, h);
    ctx.restore();
    return;
  }
  ctx.scale(s, s);
  const stroke = (path: string, long: number, line = 9) => {
    ctx.lineWidth = line;
    ctx.setLineDash([long * drawn, long]);
    ctx.stroke(new Path2D(path));
  };
  const pop = () => ctx.scale(0.6 + 0.4 * drawn, 0.6 + 0.4 * drawn);
  if (id === 'arrow') {
    stroke('M-42 26C-30-22 6-34 36-12', 100);
    if (drawn > 0.75) stroke('M14-26 38-11 26 14', 60);
  } else if (id === 'ring') stroke('M12-40C-30-46-48-18-44 8-38 40 10 46 34 26 56 4 36-36-14-38', 300, 7);
  else if (id === 'underline') stroke('M-46 0C-20-8 20-9 46-3 20 0-6 3-22 9', 170, 6);
  else if (id === 'check') {
    pop();
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = inkOn(color);
    stroke('M-20 2-5 17 22-14', 70, 10);
  } else if (id === 'cross') {
    stroke('M-30-30 30 30', 90, 15);
    stroke('M30-30-30 30', 90, 15);
  } else if (id === 'heart') {
    pop();
    const beat = 1 + 0.05 * Math.sin(t * 7);
    ctx.scale(beat, beat);
    ctx.fill(new Path2D('M0 38C-60 0-46-36-22-36-10-36-3-28 0-20 3-28 10-36 22-36 46-36 60 0 0 38Z'));
  } else if (id === 'bubble') {
    pop();
    ctx.fill(new Path2D('M-30-38H30A16 16 0 0 1 46-22V8A16 16 0 0 1 30 24H-4L-24 42V24H-30A16 16 0 0 1-46 8V-22A16 16 0 0 1-30-38Z'));
    ctx.fillStyle = inkOn(color);
    for (const x of [-20, 0, 20]) {
      ctx.beginPath();
      ctx.arc(x, -7 + Math.sin(t * 6 + x) * 3, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const points = id === 'star' ? 5 : 14;
    const inner = id === 'star' ? 0.46 : 0.78;
    pop();
    ctx.rotate(id === 'burst' ? t * 0.25 : 0);
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const r = 46 * (i % 2 ? inner : 1);
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}
