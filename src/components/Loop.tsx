'use client';

/* A film that plays without sound: a recording of the real editor, or the sample trailer, which can also be heard. The still picture comes first; the film joins when it is seen and can be paused.
   near: Only near the window, so the film never competes with the first picture.
   hear: Heard from its first bar, as a trailer is meant to be. The film may still have to join the page. */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/ui/Icon';

type Props = { name: string; alt: string; pause: string; play: string; size?: [number, number]; sound?: { hear: string; hush: string } };

export function Loop({ name, alt, pause, play, size = [1200, 750], sound }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(false);
  const [loud, setLoud] = useState(false);
  useEffect(() => {
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || saving) return;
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
  const hear = () => {
    setReady(true);
    setLoud(!loud);
    requestAnimationFrame(() => {
      const node = film.current;
      if (!node) return;
      node.muted = loud;
      if (!loud) node.currentTime = 0;
      void node.play().catch(() => undefined);
    });
  };
  return (
    <div ref={box} className={`loop${sound ? ' loop-film' : ''}`}>
      <img src={`/shots/${name}.webp`} alt={alt} width={size[0]} height={size[1]} loading="lazy" />
      {ready && (
        <video ref={film} muted={!loud} loop playsInline preload="auto" aria-hidden="true" onPlaying={(event) => (setOn(true), event.currentTarget.classList.add('seen'))} onPause={() => setOn(false)}>
          <source src={`/shots/${name}.webm`} type="video/webm" />
          <source src={`/shots/${name}.mp4`} type="video/mp4" />
        </video>
      )}
      {sound && <button type="button" className="film-snd" onClick={hear}><Icon name={loud ? 'volume' : 'mute'} /><span>{loud ? sound.hush : sound.hear}</span></button>}
      <button type="button" className="b b-icon b-40" aria-label={on ? pause : play} onClick={toggle}><Icon name={on ? 'pause' : 'play'} /></button>
    </div>
  );
}
