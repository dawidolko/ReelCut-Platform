'use client';

/* The hero: a miniature of the editor that cuts its own sample, using the same code as the real one. */
import { useMemo, useRef } from 'react';
import { useLoop, type Draw } from './useLoop';
import { framedSource, phone, riderX, rounded, sampleSound } from './paint';
import { detectSilence, cutRanges, DEFAULT_SILENCE } from '@/lib/silence';
import { frameAt, layout, totalLength } from '@/lib/timeline';
import { captionsAt, remapCaptions } from '@/lib/captions';
import { drawScene, SAMPLE_DURATION, SAMPLE_LINES } from '@/lib/scene';
import { peaks } from '@/lib/audio';
import { DEFAULT_LOOK, timecode, type Locale, type Piece } from '@/lib/project';

const MARK = 2.6;
const DROP = 1.4;
const INTRO = MARK + DROP;
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function HeroBench({ locale, label, pause, play }: { locale: Locale; label: string; pause: string; play: string }) {
  const strip = useRef<HTMLCanvasElement | null>(null);

  const edit = useMemo(() => {
    const whole: Piece[] = [{ id: 'a', mediaId: 's', from: 0, to: SAMPLE_DURATION, enabled: true, speed: 1, transition: 'cut', keys: [] }];
    let quiet: { from: number; to: number }[] = [];
    let cut = whole;
    let wave: number[] = [];
    if (typeof window !== 'undefined') {
      const sound = sampleSound(locale);
      quiet = detectSilence(sound.levels, DEFAULT_SILENCE);
      cut = cutRanges(whole, 's', quiet);
      wave = peaks(sound.samples, sound.rate, 0, SAMPLE_DURATION, 420);
    }
    const source = SAMPLE_LINES.map((line, i) => ({ id: `c${i}`, start: line.start, end: line.end, text: line.text[locale] }));
    return { whole, quiet, cut, wave, source, moved: remapCaptions(whole, cut, source), segments: layout(cut) };
  }, [locale]);

  const draw: Draw = (ctx, W, H, clock) => {
    const length = totalLength(edit.segments) || SAMPLE_DURATION;
    const t = clock % (INTRO + length);
    const playing = t >= INTRO;
    const packed = ease((t - MARK) / DROP);
    const at = playing ? t - INTRO : t;
    const source = playing ? (frameAt(edit.segments, at).layers.at(-1)?.sourceTime ?? 0) : Math.min(at * 1.4, SAMPLE_DURATION);
    const caption = captionsAt(playing ? edit.moved : edit.source, playing ? at : source)[0] ?? null;
    const centre = riderX(source);

    ctx.clearRect(0, 0, W, H);
    const gap = Math.max(8, W * 0.016);
    const top = (W - gap) / (16 / 9 + 9 / 16);
    const wide = (top * 16) / 9;
    framedSource(ctx, 0, 0, wide, top, source, centre);
    phone(ctx, wide + gap, 0, W - wide - gap, top, source, centre, caption, { ...DEFAULT_LOOK, size: 0.12 }, playing ? at : source);

    // Ruler and timecode.
    const rulerY = top + gap;
    const bandY = rulerY + 18;
    const rest = H - bandY;
    const thumbH = rest * 0.5;
    const waveY = bandY + thumbH + 4;
    const waveH = rest - thumbH - 8;
    ctx.fillStyle = '#a9977e';
    ctx.font = '500 10px Martian, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(timecode(playing ? at : source), 0, rulerY + 6);
    ctx.textAlign = 'right';
    ctx.fillText(timecode(packed > 0.5 ? length : SAMPLE_DURATION), W, rulerY + 6);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(169,151,126,0.5)';
    for (let i = 1; i < 28; i += 1) ctx.fillRect(70 + (i * (W - 140)) / 28, rulerY + 4, 1, i % 4 ? 4 : 8);

    if (!strip.current || strip.current.width !== 112 * 14) {
      const canvas = document.createElement('canvas');
      canvas.width = 112 * 14;
      canvas.height = 63;
      const c = canvas.getContext('2d')!;
      for (let i = 0; i < 14; i += 1) {
        c.save();
        c.translate(i * 112, 0);
        c.beginPath();
        c.rect(0, 0, 112, 63);
        c.clip();
        drawScene(c, 112, 63, i + 0.5);
        c.restore();
      }
      strip.current = canvas;
    }

    const block = (from: number, to: number, x: number, w: number) => {
      if (w < 1) return;
      ctx.save();
      rounded(ctx, x, bandY, w, rest, 6);
      ctx.clip();
      ctx.drawImage(strip.current!, (from / SAMPLE_DURATION) * strip.current!.width, 0, ((to - from) / SAMPLE_DURATION) * strip.current!.width, 63, x, bandY, w, thumbH);
      ctx.fillStyle = '#122a25';
      ctx.fillRect(x, waveY - 4, w, waveH + 12);
      ctx.fillStyle = '#79cdb8';
      for (let px = 0; px < w; px += 3) {
        const second = from + (px / w) * (to - from);
        const v = edit.wave[Math.floor((second / SAMPLE_DURATION) * edit.wave.length)] ?? 0;
        const h = Math.max(1, Math.min(1, v * 2) * waveH);
        ctx.fillRect(x + px, waveY + (waveH - h) / 2, 2, h);
      }
      ctx.restore();
    };

    const unit = W / SAMPLE_DURATION;
    // The quiet parts fall out of the strip.
    const marked = ease((t - 0.6) / 1.6);
    edit.quiet.forEach((range, i) => {
      if (packed >= 1) return;
      ctx.save();
      ctx.globalAlpha = 1 - packed;
      ctx.translate(0, packed * packed * 40);
      block(range.from, range.to, range.from * unit, (range.to - range.from) * unit);
      if (marked > i / (edit.quiet.length + 1)) {
        ctx.fillStyle = 'rgba(255,106,72,0.42)';
        rounded(ctx, range.from * unit, bandY, (range.to - range.from) * unit, rest, 6);
        ctx.fill();
        ctx.strokeStyle = '#ff6a48';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(range.from * unit + 4, bandY + rest - 6);
        ctx.lineTo(range.to * unit - 4, bandY + 6);
        ctx.stroke();
      }
      ctx.restore();
    });

    let cursor = 0;
    edit.cut.forEach((piece) => {
      const span = piece.to - piece.from;
      const x = piece.from * unit * (1 - packed) + (cursor / length) * W * packed;
      const w = span * unit * (1 - packed) + (span / length) * W * packed;
      block(piece.from, piece.to, x + 1, w - 2);
      cursor += span;
    });

    const head = playing ? (at / length) * W : source * unit * (1 - packed);
    ctx.fillStyle = '#ffb224';
    ctx.fillRect(Math.min(W - 2, head), bandY - 6, 2, rest + 6);
    ctx.beginPath();
    ctx.moveTo(head - 6, bandY - 12);
    ctx.lineTo(head + 8, bandY - 12);
    ctx.lineTo(head + 1, bandY - 3);
    ctx.fill();
  };

  // The still frame is mid-playback: pauses already gone and a caption on screen.
  const { ref, playing, toggle } = useLoop(draw, INTRO + 1.7);

  return (
    <figure className="relative min-w-0">
      <canvas ref={ref} role="img" aria-label={label} className="block aspect-[10/7] w-full" />
      <button type="button" onClick={toggle} className="btn mt-2 text-sm">
        <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true" fill="currentColor">
          {playing ? <path d="M3 2h4v12H3zM9 2h4v12H9z" /> : <path d="M4 2l10 6-10 6z" />}
        </svg>
        {playing ? pause : play}
      </button>
    </figure>
  );
}
