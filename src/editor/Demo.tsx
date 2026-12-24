'use client';

/*
 * The film of the home page: the engine of the editor with a short project, and three things to do with it. A press on a word
 * cuts it out of the picture and the sound, a press on a cut word brings it back, and the strip below shows what is left.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { SiteCopy } from '@/content/site';
import { timecode, type Locale } from '@/lib/project';
import { totalLength } from '@/lib/timeline';
import { longPauses, restoreCut, type Cut } from '@/lib/transcript';
import { Icon } from '@/ui/Icon';
import type { Asset } from './engine/assets';
import { layersAt } from './engine/compose';
import { sourceAt } from '@/lib/motion';
import { Session, SessionContext, useSession, useTime } from './session';

type Props = { locale: Locale; t: SiteCopy['live']; loud: boolean; onReady: () => void };
const short = (seconds: number) => timecode(seconds).replace(/\.\d$/, '');

export function Demo({ locale, t, loud, onReady }: Props) {
  const session = useMemo(() => new Session(locale), [locale]);
  useEffect(() => {
    // Nothing done here is written among the projects of the visitor.
    session.keeps = false;
    session.player.silent = !loud;
    void session.begin(true, 'wide', true).then(() => {
      onReady();
      if (!session.player.playing && (loud || !matchMedia('(prefers-reduced-motion: reduce)').matches)) void session.toggle();
    });
    return () => session.player.destroy();
    // `onReady` is a new function on every render and is only needed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  return <SessionContext value={session}><Film t={t} /></SessionContext>;
}

function Film({ t }: { t: Props['t'] }) {
  const session = useSession();
  const box = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const { playing, silent } = session.player;
  useEffect(() => {
    session.show(screen.current);
    // Out of sight it rests, so the page never keeps talking from below; a silent film goes on when it is seen again.
    let rest = false;
    const watch = new IntersectionObserver(([entry]) => {
      const { player } = session;
      if (!entry.isIntersecting && player.playing) (rest = player.silent), session.pause();
      else if (entry.isIntersecting && rest) (rest = false), void session.toggle();
    }, { threshold: 0.2 });
    watch.observe(box.current!);
    // Without sound it starts over at the end. With sound it stops, as a player does.
    const again = session.watchTime(() => {
      if (session.player.silent && session.player.playing && session.time >= totalLength(session.project) - 0.06) session.seek(0);
    });
    return () => {
      watch.disconnect();
      again();
      session.show(null);
    };
  }, [session]);
  const hear = () => {
    const from = silent ? 0 : session.time;
    session.pause();
    session.player.silent = !silent;
    session.seek(from);
    void session.toggle();
  };
  return (
    <div ref={box} className="film-in">
      <div className="film-pic">
        <canvas ref={screen} width="1280" height="720" role="img" aria-label={t.picture} onClick={() => void session.toggle()} />
        <button type="button" className="film-snd" onClick={hear}><Icon name={silent ? 'mute' : 'volume'} />{silent ? t.hear : t.hush}</button>
      </div>
      <Words t={t} />
      <div className="film-row">
        <button type="button" className="film-play" aria-label={playing ? t.pause : t.play} onClick={() => void session.toggle()}><Icon name={playing ? 'pause' : 'play'} size={22} /></button>
        <Strip t={t} />
        <Clock />
      </div>
    </div>
  );
}

function Clock() {
  const session = useSession();
  const time = useTime(0.25);
  return <p className="film-t num"><b>{short(time)}</b> / {short(totalLength(session.project))}</p>;
}

function Words({ t }: { t: Props['t'] }) {
  const session = useSession();
  const { project } = session;
  const { list, marks } = session.spoken();
  const area = useRef<HTMLDivElement>(null);
  const first = useRef(project);
  if (!first.current.clips.length) first.current = project;
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState('');
  const cuts = session.cuts();
  const pauses = longPauses(list);
  const left = marks.size + pauses.length;
  const whole = project === first.current;

  useEffect(() => {
    let last: Element | null = null;
    const mark = () => {
      const { time } = session;
      const i = list.findLastIndex((w) => w.at <= time + 0.02);
      const node = i >= 0 && time < list[i].until + 0.4 ? (area.current?.querySelector(`[data-w="${i}"]`) ?? null) : null;
      if (node === last) return;
      last?.classList.remove('say');
      node?.classList.add('say');
      last = node;
      // The words follow the voice inside their own box; the page itself never moves.
      const room = area.current;
      if (!node || !room || room.scrollHeight <= room.clientHeight + 4) return;
      const top = (node as HTMLElement).offsetTop - room.offsetTop;
      if (top < room.scrollTop || top > room.scrollTop + room.clientHeight - 64) room.scrollTo({ top: Math.max(0, top - 32), behavior: 'smooth' });
    };
    mark();
    return session.watchTime(mark);
  }, [session, list]);

  /** Plays on from just before the change, so the result is seen and heard at once. */
  const show = (from: number) => {
    session.pause();
    session.seek(Math.max(0, from - 1.4));
    void session.toggle();
  };
  const cut = (i: number) => {
    const word = list[i];
    if (!word || list.length < 3) return;
    const was = totalLength(project);
    session.cutPicked([i]);
    setSaid(`${t.gone}: ${word.text.replace(/[.,]$/, '')}. ${short(was)} → ${short(totalLength(session.project))}`);
    show(word.at);
  };
  const back = (gap: Cut) => {
    session.edit((p) => restoreCut(p, gap));
    show(gap.at);
  };
  const cutAll = () => {
    const before = session.project;
    session.cutPauses();
    session.cutMarked(['filler', 'repeat', 'phrase']);
    setSaid(`${t.gone}. ${short(totalLength(before))} → ${short(totalLength(session.project))}`);
    show(1.4);
  };
  const key = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }[event.key];
    const here = Number((event.target as HTMLElement).dataset.w ?? at);
    if (event.key === 'Delete' || event.key === 'Backspace') return event.preventDefault(), cut(here);
    if (!by) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(list.length - 1, here + by));
    setAt(next);
    area.current?.querySelector<HTMLElement>(`[data-w="${next}"]`)?.focus();
  };
  return (
    <section className="film-words" aria-label={t.title}>
      <h2>{t.title}</h2>
      <div ref={area} className="film-text" lang="en" role="group" aria-label={t.words} onKeyDown={key}>
        {list.map((word, i) => {
          const gap = cuts.find((c) => i === list.findIndex((w) => w.at >= c.at - 0.02));
          const next = list[i + 1];
          return (
            <span key={word.id}>
              {gap && <button type="button" className="fw gone" aria-label={`${t.back}: ${gap.words.map((w) => w.text).join(' ')}`} onClick={() => back(gap)}>{gap.words.map((w) => w.text).join(' ')}</button>}{gap && ' '}
              <button type="button" data-w={i} tabIndex={i === Math.min(at, list.length - 1) ? 0 : -1} className={`fw${marks.has(i) ? ' mark' : ''}`} onFocus={() => setAt(i)} onClick={() => cut(i)}>{word.text}</button>{' '}
              {next && next.at - word.until >= 0.7 && <i className="film-gap num">{(next.at - word.until).toFixed(1)} s</i>}{' '}
            </span>
          );
        })}
      </div>
      <div className="film-do">
        {left > 0 ? <button type="button" className="b b-44 b-main" onClick={cutAll}><Icon name="split" />{t.cutAll}</button> : null}
        {!whole && <button type="button" className="b b-44 b-line" onClick={() => (session.edit(() => first.current), setSaid(''), show(0))}><Icon name="undo" />{t.reset}</button>}
        <p role="status">{said}</p>
      </div>
    </section>
  );
}

const frameOf = (asset: Asset | undefined, share: number) => asset?.thumbs[Math.min(asset.thumbs.length - 1, Math.max(0, Math.floor(share * asset.thumbs.length)))];

/** The film as frames, side by side. A cut shows as a thin gap, and the frames that went are no longer there. */
function Strip({ t }: { t: Props['t'] }) {
  const session = useSession();
  const { project, loading } = session;
  const canvas = useRef<HTMLCanvasElement>(null);
  const total = totalLength(project);
  const time = useTime(0.05);
  useEffect(() => {
    const node = canvas.current!;
    const draw = () => {
      const [w, h] = [node.clientWidth, node.clientHeight];
      const dense = Math.min(2, devicePixelRatio || 1);
      node.width = Math.max(1, Math.round(w * dense));
      node.height = Math.max(1, Math.round(h * dense));
      const ctx = node.getContext('2d')!;
      ctx.scale(dense, dense);
      const count = Math.max(1, Math.round(w / ((h * 16) / 9)));
      const step = w / count;
      for (let i = 0; i < count; i += 1) {
        const at = ((i + 0.5) / count) * total;
        const clip = layersAt(project, at).reverse().find(({ clip: c }) => c.kind === 'video')?.clip;
        const media = session.media(clip);
        const image = clip && media && frameOf(session.assets.get(media.id), sourceAt(clip, at - clip.start) / media.duration);
        if (image) ctx.drawImage(image, i * step, (h - (step * 9) / 16) / 2, step + 0.5, (step * 9) / 16);
      }
      ctx.globalCompositeOperation = 'destination-out';
      for (const clip of project.clips.filter((c) => c.trackId === 'video' && c.start > 0.01)) ctx.fillRect((clip.start / total) * w - 1.5, 0, 3, h);
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(node);
    return () => watch.disconnect();
  }, [project, loading, session, total]);
  return (
    <div className="film-strip">
      <canvas ref={canvas} aria-hidden="true" />
      <i style={{ left: `${Math.min(100, (time / total) * 100)}%` }} />
      <input type="range" min={0} max={total} step={0.05} value={time} aria-label={t.position} aria-valuetext={short(time)} onChange={(event) => session.seek(Number(event.target.value))} />
    </div>
  );
}
