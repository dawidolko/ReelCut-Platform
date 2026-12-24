'use client';

/* A silent recording of the real editor. The still picture comes first; the film joins when it is seen and can be paused. */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/ui/Icon';

export function Loop({ name, alt, pause, play }: { name: string; alt: string; pause: string; play: string }) {
  const box = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || saving) return;
    // Only near the window, so the film never competes with the first picture.
    const near = new IntersectionObserver(([entry]) => entry.isIntersecting && (setReady(true), near.disconnect()), { rootMargin: '200px' });
    near.observe(box.current!);
    return () => near.disconnect();
  }, []);
  useEffect(() => {
    const node = film.current;
    if (!ready || !node) return;
    const watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? void node.play().catch(() => undefined) : node.pause()), { threshold: 0.2 });
    watch.observe(node);
    return () => watch.disconnect();
  }, [ready]);
  const toggle = () => {
    if (!ready) return setReady(true);
    if (film.current?.paused) void film.current.play();
    else film.current?.pause();
  };
  return (
    <div ref={box} className="loop">
      <img src={`/shots/${name}.webp`} alt={alt} width="1200" height="750" loading="lazy" />
      {ready && (
        <video ref={film} muted loop playsInline preload="auto" aria-hidden="true" onPlaying={(event) => (setOn(true), event.currentTarget.classList.add('seen'))} onPause={() => setOn(false)}>
          <source src={`/shots/${name}.webm`} type="video/webm" />
          <source src={`/shots/${name}.mp4`} type="video/mp4" />
        </video>
      )}
      <button type="button" className="b b-icon b-40" aria-label={on ? pause : play} onClick={toggle}><Icon name={on ? 'pause' : 'play'} /></button>
    </div>
  );
}
