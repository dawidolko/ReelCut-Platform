'use client';

/* The landing page tools at work: each one runs the editor's own code on the sample clip. */
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useLoop, type Draw } from './useLoop';
import { framedSource, phone, riderX, sampleSound } from './paint';
import { detectSilence, DEFAULT_SILENCE } from '@/lib/silence';
import { peaks } from '@/lib/audio';
import { drawScene, SAMPLE_DURATION } from '@/lib/scene';
import { ASPECTS, DEFAULT_LOOK, clamp, type AspectId, type CaptionStyleId, type Locale } from '@/lib/project';
import { sourceRect } from '@/lib/crop';
import { SITE_COPY } from '@/content/site';

function PauseButton({ playing, toggle, locale }: { playing: boolean; toggle: () => void; locale: Locale }) {
  const t = SITE_COPY[locale].hero;
  return (
    <button type="button" onClick={toggle} className="btn text-sm">
      {playing ? t.pause : t.play}
    </button>
  );
}

export function SilenceDemo({ locale }: { locale: Locale }) {
  const t = SITE_COPY[locale].silence;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [threshold, setThreshold] = useState(DEFAULT_SILENCE.threshold);
  const [minSilence, setMin] = useState(DEFAULT_SILENCE.minSilence);
  const [kept, setKept] = useState(SAMPLE_DURATION);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !width) return;
    const sound = sampleSound(locale);
    const quiet = detectSilence(sound.levels, { ...DEFAULT_SILENCE, threshold, minSilence });
    setKept(SAMPLE_DURATION - quiet.reduce((sum, r) => sum + r.to - r.from, 0));
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const height = el.clientHeight;
    el.width = width * ratio;
    el.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const bars = Math.floor(width / 4);
    peaks(sound.samples, sound.rate, 0, SAMPLE_DURATION, bars).forEach((value, i) => {
      const second = ((i + 0.5) / bars) * SAMPLE_DURATION;
      const cut = quiet.some((r) => second >= r.from && second < r.to);
      const h = Math.max(2, Math.min(1, value * 1.8) * (height - 24));
      ctx.fillStyle = cut ? '#ff6a48' : '#79cdb8';
      ctx.fillRect(i * 4, (height - h) / 2, 3, h);
    });
    for (const r of quiet) {
      const x = (r.from / SAMPLE_DURATION) * width;
      const w = ((r.to - r.from) / SAMPLE_DURATION) * width;
      ctx.fillStyle = 'rgba(255,106,72,0.2)';
      ctx.fillRect(x, 0, w, height);
      ctx.fillStyle = '#ff6a48';
      ctx.fillRect(x, 0, w, 3);
    }
  }, [locale, threshold, minSilence, width]);

  return (
    <div className="min-w-0">
      <canvas ref={canvas} role="img" aria-label={t.wave} className="stage h-40 sm:h-52" />
      <div className="mt-4 grid gap-x-6 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-text">
          {t.threshold}: <span className="font-mono text-xs">{threshold} dB</span>
          <input type="range" className="range" min={-60} max={-20} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
        </label>
        <label className="block text-sm font-semibold text-text">
          {t.pause}: <span className="font-mono text-xs">{minSilence.toFixed(2)} s</span>
          <input type="range" className="range" min={0.2} max={2} step={0.05} value={minSilence} onChange={(e) => setMin(Number(e.target.value))} />
        </label>
      </div>
      <p className="mt-2 font-display text-3xl font-bold text-text" aria-live="polite">
        {t.result} {kept.toFixed(1)} s <span className="text-text-4">{t.of} {SAMPLE_DURATION} s</span>
      </p>
    </div>
  );
}

const STYLES: CaptionStyleId[] = ['pop', 'highlight', 'bar', 'outline', 'type'];

export function CaptionDemo({ locale }: { locale: Locale }) {
  const t = SITE_COPY[locale].captions;
  const [style, setStyle] = useState<CaptionStyleId>('highlight');
  const [guides, setGuides] = useState(true);
  const [text, setText] = useState(t.sample);

  const draw: Draw = (ctx, W, H, clock) => {
    const time = clock % 3.6;
    ctx.clearRect(0, 0, W, H);
    phone(ctx, 1, 1, W - 2, H - 2, clock % SAMPLE_DURATION, riderX(clock % SAMPLE_DURATION), { id: 'd', start: 0.2, end: 3, text: text || t.sample }, { ...DEFAULT_LOOK, style, size: 0.1, y: 0.66 }, time);
    if (guides) {
      ctx.strokeStyle = '#79cdb8';
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(W * 0.08, H * 0.11, W * 0.73, H * 0.66);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(121,205,184,0.2)';
      ctx.fillRect(W * 0.83, H * 0.45, W * 0.13, H * 0.35);
      ctx.fillRect(W * 0.04, H * 0.8, W * 0.92, H * 0.17);
    }
  };
  const { ref, playing, toggle } = useLoop(draw, 2.4);

  return (
    <div className="grid min-w-0 items-center gap-6 sm:grid-cols-[minmax(0,17rem)_1fr]">
      <canvas ref={ref} role="img" aria-label={t.preview} className="mx-auto aspect-[9/16] w-full max-w-[17rem] [transform:perspective(900px)_rotateY(7deg)]" />
      <div className="min-w-0">
        <label className="block text-sm font-semibold text-text">
          {t.yours}
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} className="mt-1 block min-h-11 w-full rounded-lg border border-edge-2 bg-panel px-3 text-base text-text" />
        </label>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t.style}>
          {STYLES.map((id) => (
            <button key={id} type="button" className="btn" aria-pressed={style === id} onClick={() => setStyle(id)}>
              {t.styles[id]}
            </button>
          ))}
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-3 font-semibold text-text">
          <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} className="size-5 accent-[var(--color-lamp)]" />
          {t.guides}
        </label>
        <div className="mt-2">
          <PauseButton playing={playing} toggle={toggle} locale={locale} />
        </div>
      </div>
    </div>
  );
}

export function CropDemo({ locale }: { locale: Locale }) {
  const t = SITE_COPY[locale].crop;
  // Null follows the rider; a number is where the visitor left the frame.
  const [manual, setManual] = useState<number | null>(null);
  const hit = useRef({ w: 1 });

  const draw: Draw = (ctx, W, H, clock) => {
    const time = clock % SAMPLE_DURATION;
    const centre = manual ?? riderX(time);
    ctx.clearRect(0, 0, W, H);
    const gap = Math.max(10, W * 0.02);
    const h = (W - gap) / (16 / 9 + 9 / 16);
    const w = (h * 16) / 9;
    hit.current.w = w;
    framedSource(ctx, 0, (H - h) / 2, w, h, time, centre);
    phone(ctx, w + gap, (H - h) / 2, W - w - gap, h, time, centre, null, DEFAULT_LOOK, 0);
  };
  const { ref, playing, toggle } = useLoop(draw, 4);

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!event.buttons) return;
    const box = event.currentTarget.getBoundingClientRect();
    setManual(clamp((event.clientX - box.left) / hit.current.w, 0.15, 0.85));
  };

  return (
    <div className="min-w-0">
      <canvas ref={ref} role="img" aria-label={t.source} onPointerDown={move} onPointerMove={move} className="block aspect-[23/10] w-full cursor-grab [touch-action:pan-y]" />
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <label className="min-w-0 flex-1 basis-52 text-sm font-semibold text-text">
          {t.where}
          <input type="range" className="range" min={15} max={85} value={Math.round((manual ?? 0.5) * 100)} onChange={(e) => setManual(Number(e.target.value) / 100)} />
        </label>
        <PauseButton playing={playing} toggle={toggle} locale={locale} />
      </div>
    </div>
  );
}

const SHAPES: { aspect: AspectId; size: string }[] = [
  { aspect: 'vertical', size: '1080×1920' },
  { aspect: 'portrait', size: '1080×1350' },
  { aspect: 'square', size: '1080×1080' },
  { aspect: 'wide', size: '1920×1080' },
];

export function ShapesDemo({ locale }: { locale: Locale }) {
  const t = SITE_COPY[locale].shapes;
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  const centre = useMemo(() => riderX(3.2), []);

  useEffect(() => {
    refs.current.forEach((canvas, i) => {
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const rect = sourceRect(1280, 720, canvas.width / canvas.height, { x: centre, y: 0.5, zoom: 1 });
      const scale = canvas.height / rect.sh;
      ctx.setTransform(1, 0, 0, 1, -rect.sx * scale, -rect.sy * scale);
      drawScene(ctx, 1280 * scale, 720 * scale, 3.2 + i * 0.001);
    });
  }, [centre]);

  return (
    <ul className="flex flex-wrap items-end justify-center gap-x-5 gap-y-8">
      {SHAPES.map((shape, i) => {
        const ratio = ASPECTS[shape.aspect]!;
        return (
          <li key={shape.aspect} className="min-w-0" style={{ width: `min(calc(50% - 0.7rem), ${Math.round(Math.sqrt(ratio) * 17)}rem)` }}>
            <canvas
              ref={(el) => {
                refs.current[i] = el;
              }}
              width={Math.round(360 * Math.sqrt(ratio) * 1.4)}
              height={Math.round((360 * 1.4) / Math.sqrt(ratio))}
              role="img"
              aria-label={`${t.alt} ${shape.size}`}
              className="block w-full rounded-xl border border-edge-2 shadow-2xl shadow-black/40"
              style={{ aspectRatio: String(ratio) }}
            />
            <p className="mt-2 font-semibold text-text">{t.names[i]}</p>
            <p className="font-mono text-xs text-text-4">{shape.size}</p>
          </li>
        );
      })}
    </ul>
  );
}
