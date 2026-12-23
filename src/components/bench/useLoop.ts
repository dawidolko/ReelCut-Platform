'use client';

/* A canvas animation loop that sizes itself, rests off screen and holds still for reduced motion. */
import { useEffect, useRef, useState } from 'react';

export type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => void;

export function useLoop(draw: Draw, stillAt: number) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  const [playing, setPlaying] = useState(true);
  const state = useRef({ time: 0, playing: true });
  latest.current = draw;
  state.current.playing = playing;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let visible = true;
    let frame = 0;
    let last = 0;
    state.current.time = stillAt;
    let moved = false;

    const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    observer.observe(canvas);

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const delta = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (!visible || !canvas.clientWidth) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      // The accessibility panel's "Stop animations" holds the picture too.
      if (state.current.playing && !document.documentElement.classList.contains('a11yp-motion')) {
        // The first moving frame starts the story from the top.
        if (!moved) state.current.time = 0;
        moved = true;
        state.current.time += delta;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      latest.current(ctx, canvas.clientWidth, canvas.clientHeight, state.current.time);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [stillAt]);

  return { ref, playing, toggle: () => setPlaying((value) => !value) };
}
