/* Paints a caption layer on a canvas. The preview, the export and the landing page all use this one painter. */
import type { Caption, CaptionLook } from './project.ts';
import { wordTimes, type Word } from './captions.ts';

export const CAPTION_FONT = 'Bricolage, system-ui, sans-serif';
const MONO_FONT = 'Martian, ui-monospace, monospace';

function wrap(ctx: CanvasRenderingContext2D, words: Word[], max: number): Word[][] {
  const lines: Word[][] = [[]];
  for (const word of words) {
    const line = lines[lines.length - 1];
    const trial = [...line, word].map((w) => w.text).join(' ');
    if (line.length && ctx.measureText(trial).width > max) lines.push([word]);
    else line.push(word);
  }
  return lines;
}

export function drawCaption(
  ctx: CanvasRenderingContext2D,
  caption: Caption,
  look: CaptionLook,
  time: number,
  width: number,
  height: number,
): void {
  let words = wordTimes(caption);
  if (!words.length) return;
  // The pop style shows three words at a time, the way short-form captions do.
  if (look.style === 'pop') {
    const current = Math.max(0, words.findIndex((word) => time < word.end));
    const group = Math.floor(current / 3) * 3;
    words = words.slice(group, group + 3);
  }

  const size = Math.round(Math.min(width, height) * look.size);
  ctx.save();
  ctx.filter = 'none';
  ctx.font = look.style === 'type' ? `600 ${Math.round(size * 0.72)}px ${MONO_FONT}` : `800 ${size}px ${CAPTION_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  const lines = wrap(ctx, words, width * 0.82);
  const leading = size * 1.2;
  const top = look.y * height - ((lines.length - 1) * leading) / 2;
  const space = ctx.measureText(' ').width;
  let typed = Math.floor(
    ((time - caption.start) / Math.max(0.1, (caption.end - caption.start) * 0.7)) * caption.text.length,
  );

  lines.forEach((line, row) => {
    const widths = line.map((word) => ctx.measureText(word.text).width);
    const total = widths.reduce((sum, w) => sum + w, 0) + space * (line.length - 1);
    const y = top + row * leading;
    let x = (width - total) / 2;

    if (look.style === 'bar' || look.style === 'type') {
      ctx.fillStyle = 'rgba(14,9,6,0.82)';
      ctx.fillRect(x - size * 0.35, y - leading / 2, total + size * 0.7, leading);
    }

    line.forEach((word, index) => {
      const active = time >= word.start && time < word.end;
      const w = widths[index];
      let text = word.text;
      ctx.save();
      if (look.style === 'type') {
        text = text.slice(0, Math.max(0, typed));
        typed -= word.text.length + 1;
      }
      if (look.style === 'pop') {
        if (time < word.start) {
          ctx.restore();
          x += w + space;
          return;
        }
        const age = Math.min(1, (time - word.start) / 0.16);
        const scale = (active ? 1.08 : 1) * (0.6 + 0.4 * age + Math.sin(age * Math.PI) * 0.16);
        ctx.translate(x + w / 2, y);
        ctx.scale(scale, scale);
        ctx.translate(-(x + w / 2), -y);
      }
      if (look.style === 'highlight' && active) {
        ctx.fillStyle = look.accent;
        ctx.beginPath();
        ctx.roundRect(x - size * 0.14, y - size * 0.62, w + size * 0.28, size * 1.2, size * 0.18);
        ctx.fill();
      }
      const onPill = look.style === 'highlight' && active;
      if (look.style === 'pop' || look.style === 'outline' || (look.style === 'highlight' && !onPill)) {
        ctx.strokeStyle = 'rgba(14,9,6,0.92)';
        ctx.lineWidth = Math.max(2, size * 0.18);
        ctx.strokeText(text, x, y);
      }
      ctx.fillStyle = onPill ? '#1b1207' : look.style === 'pop' && active ? look.accent : '#fffaf0';
      ctx.fillText(text, x, y);
      ctx.restore();
      x += w + space;
    });
  });
  ctx.restore();
}
