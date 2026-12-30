'use client';

/* The timeline: ruler, overview, track headers and clips with trimming, moving, snapping, key marks and transition handles.
   Film: Thumbnails and the waveform of a clip, drawn once per size.
   `view` stands for the size and the trim, which settle a moment after the last drag event.
   zoomTo: Zooms while the moment under the pointer, or the playhead, stays where it is.
   show: Keeps the playhead in view, by turning the page in playback, unless something is being dragged. A hand
   that scrolled away is left alone until the time changes.
   follow: Follows a press until it ends. Reaching an edge of the timeline scrolls it.
   On touch the first tap selects, so that a swipe can still scroll the timeline.
   Overview: The whole project in one strip, with the visible part framed. Press or drag to go there. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as Press } from 'react';
import { peaks } from '@/lib/audio';
import { sourceAt } from '@/lib/motion';
import { clamp, frameCode, type Clip, type Prop, type Track } from '@/lib/project';
import { addTrack, closeGaps, endOf, moveClips, snap, snapPoints, totalLength, trim } from '@/lib/timeline';
import { Icon, type IconName } from '@/ui/Icon';
import { Button, IconButton, Menu } from '@/ui/ui';
import type { Asset } from './engine/assets';
import { useSession, useTime, type Session } from './session';
import type { Key } from './strings';

const HEIGHT: Record<Track['kind'], number> = { video: 62, overlay: 46, text: 33, voice: 42, music: 42 };
const TRACK_ICON: Record<Track['kind'], IconName> = { video: 'media', overlay: 'image', text: 'text', voice: 'mic', music: 'music' };
const ORDER: Record<Track['kind'], number> = { text: 0, overlay: 1, video: 2, voice: 3, music: 4 };
const STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
const PAD = 16;

const rows = (tracks: Track[]) => [...tracks].reverse().sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);

export const clipName = (session: Session, clip: Clip) => clip.text?.text || session.media(clip)?.name || (clip.sticker ? session.say(`x_${clip.sticker}`) : '');

function Film({ clip, asset, width, height }: { clip: Clip; asset: Asset | undefined; width: number; height: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setView([width, height, clip.from, clip.length, clip.speed, clip.speedEnd].join()), 40);
    return () => clearTimeout(id);
  }, [width, height, clip.from, clip.length, clip.speed, clip.speedEnd]);
  useEffect(() => {
    const node = canvas.current;
    if (!node || !asset) return;
    const w = Math.min(6000, Math.max(1, Math.round(width)));
    const density = w > 3000 ? 1 : Math.min(2, devicePixelRatio);
    node.width = w * density;
    node.height = height * density;
    const ctx = node.getContext('2d')!;
    ctx.scale(density, density);
    const wave = asset.sound ? (asset.thumbs.length ? height * 0.36 : height) : 0;
    const film = height - wave;
    if (asset.thumbs.length) {
      const first = asset.thumbs[0] as HTMLCanvasElement;
      const step = Math.max(24, (film * first.width) / first.height);
      for (let x = 0; x < w; x += step) {
        const source = sourceAt(clip, ((x + step / 2) / w) * clip.length);
        const index = asset.image ? 0 : clamp(Math.floor((source / (asset.sound ? asset.sound.channels[0].length / asset.sound.sampleRate : (asset.thumbs.length / 1.5))) * asset.thumbs.length), 0, asset.thumbs.length - 1);
        ctx.drawImage(asset.thumbs[index], x, 0, step, film);
      }
    }
    if (asset.sound) {
      const bars = Math.max(1, Math.floor(w / 3));
      const tops = peaks(asset.sound.channels[0], asset.sound.sampleRate, clip.from, sourceAt(clip, clip.length), bars);
      const middle = film + wave / 2;
      ctx.fillStyle = 'rgba(236, 242, 247, .62)';
      tops.forEach((v, i) => {
        const h = Math.max(1, v * wave * 0.92);
        ctx.fillRect(i * 3, middle - h / 2, 2, h);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, asset]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

export function Timeline({ phone, onEdit }: { phone: boolean; onEdit: () => void }) {
  const session = useSession();
  const { project, say, selected } = session;
  const { fps } = project.format;
  const total = totalLength(project);
  const scroller = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(800);
  const [zoom, setZoom] = useState<number | null>(null);
  const [marquee, setMarquee] = useState<CSSProperties | null>(null);
  const [left, setLeft] = useState(0);
  const head = phone ? 44 : 156;
  const room = Math.max(120, wide - head - PAD * 2);
  const fitted = clamp(room / Math.max(4, total * 1.03), 2, 200);
  const scale = zoom ?? (phone ? Math.max(fitted, 34) : fitted);
  const lane = Math.max(room, (total + 6) * scale);
  const fingers = useRef<{ wide: number; scale: number } | null>(null);
  const anchor = useRef<{ time: number; x: number } | null>(null);

  useLayoutEffect(() => {
    const node = scroller.current!;
    const watch = new ResizeObserver(() => setWide(node.clientWidth));
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  const zoomTo = useCallback((next: number, x?: number) => {
    const node = scroller.current!;
    const place = x ?? clamp(session.time * scale - node.scrollLeft + PAD, 0, room);
    anchor.current = { time: (node.scrollLeft + place - PAD) / scale, x: place };
    setZoom(clamp(next, Math.min(4, fitted), 600));
  }, [session, scale, fitted, room]);
  useLayoutEffect(() => {
    if (!anchor.current || !scroller.current) return;
    scroller.current.scrollLeft = anchor.current.time * scale + PAD - anchor.current.x;
    anchor.current = null;
  }, [scale]);
  useEffect(() => {
    const node = scroller.current!;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomTo(scale * Math.exp(-event.deltaY * 0.004), event.clientX - node.getBoundingClientRect().left - head);
    };
    const spread = (event: TouchEvent) => Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY);
    const pinch = (event: TouchEvent) => {
      if (event.touches.length !== 2) return void (fingers.current = null);
      event.preventDefault();
      const wide = Math.max(30, spread(event));
      fingers.current ??= { wide, scale };
      zoomTo((fingers.current.scale * wide) / fingers.current.wide, (event.touches[0].clientX + event.touches[1].clientX) / 2 - node.getBoundingClientRect().left - head);
    };
    node.addEventListener('wheel', wheel, { passive: false });
    node.addEventListener('touchmove', pinch, { passive: false });
    node.addEventListener('touchend', pinch);
    return () => {
      node.removeEventListener('wheel', wheel);
      node.removeEventListener('touchmove', pinch);
      node.removeEventListener('touchend', pinch);
    };
  }, [zoomTo, scale, head]);
  const held = useRef(false);
  const seen = useRef<number | null>(null);
  useEffect(() => void (seen.current = null), [project.id]);
  useEffect(() => {
    const show = () => {
      const node = scroller.current;
      const { time } = session;
      if (!node || held.current || time === seen.current) return;
      seen.current = time;
      const x = time * scale - node.scrollLeft;
      const { playing } = session.player;
      if (x > node.clientWidth - head - (playing ? 40 : 0) || x < 0) node.scrollLeft = time * scale - (playing ? 40 : room / 3);
    };
    show();
    return session.watchTime(show);
  }, [session, project.id, scale, head, room, lane]);

  const timeAt = (clientX: number) => (clientX - scroller.current!.getBoundingClientRect().left - head + scroller.current!.scrollLeft - PAD) / scale;

  const follow = (event: Press, move: (e: PointerEvent) => void, done?: (e: PointerEvent) => void) => {
    const id = event.pointerId;
    held.current = true;
    const step = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const area = scroller.current!.getBoundingClientRect();
      if (e.clientX > area.right - 24) scroller.current!.scrollLeft += 12;
      else if (e.clientX < area.left + head + 12) scroller.current!.scrollLeft -= 12;
      move(e);
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      removeEventListener('pointermove', step);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      held.current = false;
      seen.current = session.time;
      done?.(e);
      if (session.guide !== null) session.set({ guide: null });
    };
    addEventListener('pointermove', step);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  };

  const scrub = (event: Press) => {
    event.preventDefault();
    session.pause();
    session.seek(timeAt(event.clientX));
    follow(event, (e) => session.seek(timeAt(e.clientX)));
  };

  const reach = 8 / scale;
  const pull = (edges: number[], without: string[]) => {
    if (!session.snapping) return 0;
    const near = snap(edges, snapPoints(session.project, without, [session.time]), reach);
    if (session.guide !== near.at) session.set({ guide: near.at });
    return near.by;
  };

  const pressClip = (event: Press, clip: Clip) => {
    if (event.button) return;
    event.stopPropagation();
    const add = event.shiftKey || event.metaKey || event.ctrlKey;
    const was = selected.includes(clip.id);
    if (add) return session.select([clip.id], true);
    if (event.pointerType === 'touch' && !was) {
      follow(event, () => undefined, (e) => Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 8 && e.type === 'pointerup' && session.select([clip.id]));
      return;
    }
    if (!was) session.select([clip.id]);
    const ids = was ? selected : [clip.id];
    const before = session.project;
    const origin = event.clientX;
    const scrolled = scroller.current!.scrollLeft;
    const tag = `move-${event.timeStamp}`;
    let moved = false;
    follow(event, (e) => {
      const dx = e.clientX - origin + scroller.current!.scrollLeft - scrolled;
      if (!moved && Math.hypot(dx, e.clientY - event.clientY) < 4) return;
      moved = true;
      const wanted = dx / scale;
      const own = before.clips.filter((c) => ids.includes(c.id));
      const dt = wanted + pull(own.flatMap((c) => [c.start + wanted, endOf(c) + wanted]), ids);
      const row = document.elementsFromPoint(e.clientX, e.clientY).find((n): n is HTMLElement => n instanceof HTMLElement && Boolean(n.dataset.track));
      session.edit(() => moveClips(before, ids, dt, row?.dataset.track), tag);
    }, () => !moved && was && session.select([clip.id]));
  };

  const pressEdge = (event: Press, clip: Clip, edge: 'start' | 'end') => {
    event.stopPropagation();
    event.preventDefault();
    if (!selected.includes(clip.id)) session.select([clip.id]);
    const before = session.project;
    const tag = `trim-${event.timeStamp}`;
    follow(event, (e) => {
      const wanted = timeAt(e.clientX);
      session.edit(() => trim(before, clip.id, edge, wanted + pull([wanted], [clip.id])), tag);
    });
  };

  const pressTransition = (event: Press, clip: Clip) => {
    event.stopPropagation();
    event.preventDefault();
    const tag = `transition-${event.timeStamp}`;
    follow(event, (e) => session.edit((p) => ({ ...p, clips: p.clips.map((c) => (c.id === clip.id ? { ...c, transition: { ...c.transition, length: clamp(timeAt(e.clientX) - c.start, 0.1, Math.min(3, c.length)) } } : c)) }), tag));
  };

  const pressLane = (event: Press) => {
    if (event.button || event.pointerType === 'touch') return;
    const body = scroller.current!;
    const area = body.getBoundingClientRect();
    const from = { x: event.clientX, y: event.clientY };
    follow(event, (e) => {
      const [x1, x2] = [Math.min(from.x, e.clientX), Math.max(from.x, e.clientX)];
      const [y1, y2] = [Math.min(from.y, e.clientY), Math.max(from.y, e.clientY)];
      setMarquee({ left: x1 - area.left + body.scrollLeft, top: y1 - area.top + body.scrollTop, width: x2 - x1, height: y2 - y1 });
      const hit = [...body.querySelectorAll<HTMLElement>('[data-clip]')].filter((n) => {
        const r = n.getBoundingClientRect();
        return r.left < x2 && r.right > x1 && r.top < y2 && r.bottom > y1;
      }).map((n) => n.dataset.clip!);
      if (hit.join() !== session.selected.join()) session.select(hit);
    }, (e) => {
      setMarquee(null);
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) {
        session.select([]);
        session.pause();
        session.seek(timeAt(e.clientX));
      }
    });
  };

  const keyTrim = (event: KeyboardEvent, clip: Clip, edge: 'start' | 'end') => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    event.stopPropagation();
    session.edit((p) => trim(p, clip.id, edge, (edge === 'start' ? clip.start : endOf(clip)) + (by * (event.shiftKey ? 10 : 1)) / fps), 'key-trim');
  };

  const mark = STEPS.find((s) => s * scale >= 64) ?? 600;
  const view = { from: Math.max(0, (left - PAD) / scale), to: (left + wide - head) / scale };
  const marks = Array.from({ length: Math.ceil((view.to - view.from) / mark) + 2 }, (_, i) => (Math.floor(view.from / mark) + i) * mark);
  const label = (t: number) => (mark < 1 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(mark < 0.5 ? 2 : 1).padStart(mark < 0.5 ? 5 : 4, '0')}` : `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`);
  const toggle = (id: string, name: 'muted' | 'solo' | 'locked' | 'hidden') => session.edit((p) => ({ ...p, tracks: p.tracks.map((t) => (t.id === id ? { ...t, [name]: !t[name] } : t)) }));
  const list = rows(project.tracks).filter((t) => !phone || project.clips.some((c) => c.trackId === t.id) || t.kind === 'video');
  const trackName = (track: Track) => {
    const same = project.tracks.filter((t) => t.kind === track.kind);
    return say(`t_${track.kind}`) + (same.length > 1 ? ` ${same.indexOf(track) + 1}` : '');
  };

  return (
    <section className="tl" aria-label={say('timeline')}>
      <div className="tl-bar">
        <Button size={32} look="quiet" icon="split" onClick={() => session.split()} disabled={!total}>{say('split')}</Button>
        <i className="vr" />
        <IconButton icon="trash" label={say('delete')} keys="Del" disabled={!selected.length} onClick={() => session.remove()} />
        <IconButton icon="ripple" label={say('ripple')} keys="Shift Del" disabled={!selected.length} onClick={() => session.remove(true)} />
        <IconButton icon="copy" label={say('duplicate')} keys="Ctrl D" disabled={!selected.length} onClick={() => session.duplicate()} />
        <i className="vr" />
        <IconButton icon="marker" label={say('marker')} keys="M" onClick={() => session.addMarker()} />
        <IconButton icon="magnet" label={say('snapping')} keys="N" aria-pressed={session.snapping} onClick={() => session.set({ snapping: !session.snapping })} />
        {!phone && <IconButton icon="silence" label={say('silence')} aria-pressed={session.panel === 'silence'} onClick={() => session.set({ panel: 'silence' })} />}
        <Overview scale={scale} view={view} onMove={(t) => (scroller.current!.scrollLeft = t * scale)} />
        <IconButton icon="minus" label={say('zoomOut')} keys="−" onClick={() => zoomTo(scale / 1.4)} />
        <IconButton icon="plus" label={say('zoomIn')} keys="+" onClick={() => zoomTo(scale * 1.4)} />
        {!phone && <IconButton icon="align" label={say('fitAll')} onClick={() => setZoom(null)} />}
      </div>
      <div className="tl-body" ref={scroller} onScroll={(event) => setLeft(event.currentTarget.scrollLeft)} style={{ '--head': `${head}px` } as CSSProperties} tabIndex={-1}>
        <div className="tl-in" style={{ width: head + lane + PAD * 2, '--zero': `${head + PAD}px`, '--mark': `${mark * scale}px` } as CSSProperties}>
          <div className="tl-corner">
            <Menu label={say('addTrack')} className="b b-icon b-32 b-quiet b-tight" trigger={<Icon name="plus" />} items={[...(['text', 'overlay', 'video', 'voice', 'music'] as const).map((kind) => ({ label: say(`t_${kind}`), icon: TRACK_ICON[kind], onPick: () => session.edit((p) => addTrack(p, kind).project) }))]} />
            {!phone && <span className="num"><Clock fps={fps} /></span>}
          </div>
          <div className="tl-ruler" onPointerDown={scrub}>
            {marks.map((t) => <span key={t} className="tick num" style={{ left: head + PAD + t * scale }}>{label(t)}</span>)}
            {project.range && <i className="range" style={{ left: head + PAD + project.range.from * scale, width: (Math.min(project.range.to, total) - project.range.from) * scale }} />}
            {project.markers.map((m) => <button key={m.id} type="button" className="flag" aria-label={`${say('marker')} ${frameCode(m.t, fps)}`} style={{ left: head + PAD + m.t * scale, color: m.color }} onPointerDown={(e) => e.stopPropagation()} onClick={() => session.seek(m.t)} />)}
          </div>
          {list.map((track) => {
            const height = phone ? Math.max(44, HEIGHT[track.kind] - 2) : HEIGHT[track.kind];
            const clips = project.clips.filter((c) => c.trackId === track.id);
            const sounding = track.kind !== 'text';
            const seen = track.kind !== 'music' && track.kind !== 'voice';
            return (
              <div key={track.id} className={`tl-row${track.hidden || track.muted && !seen ? ' off' : ''}${track.locked ? ' locked' : ''}`} style={{ height }}>
                <div className="tl-head">
                  <Icon name={TRACK_ICON[track.kind]} size={16} />
                  {!phone && <span className="tl-name">{trackName(track)}</span>}
                  {!phone && (
                    <span className="tl-sw">
                      {seen && <TrackSwitch main={track.kind !== 'video'} icon={track.hidden ? 'hidden' : 'eye'} label={`${say('hide')}: ${trackName(track)}`} on={track.hidden} onClick={() => toggle(track.id, 'hidden')} />}
                      {sounding && <TrackSwitch main={track.kind !== 'overlay'} icon={track.muted ? 'mute' : 'volume'} label={`${say('mute')}: ${trackName(track)}`} on={track.muted} onClick={() => toggle(track.id, 'muted')} />}
                      <TrackSwitch text="S" label={`${say('solo')}: ${trackName(track)}`} on={track.solo} onClick={() => toggle(track.id, 'solo')} />
                      <TrackSwitch icon={track.locked ? 'lock' : 'unlock'} label={`${say('lock')}: ${trackName(track)}`} on={track.locked} onClick={() => toggle(track.id, 'locked')} />
                    </span>
                  )}
                  <Menu label={`${say('more')}: ${trackName(track)}`} className="tl-more" trigger={<Icon name={phone ? TRACK_ICON[track.kind] : 'more'} size={phone ? 20 : 16} />} items={[
                    ...(phone ? [
                      ...(seen ? [{ label: say('hide'), icon: 'hidden' as const, onPick: () => toggle(track.id, 'hidden') }] : []),
                      ...(sounding ? [{ label: say('mute'), icon: 'mute' as const, onPick: () => toggle(track.id, 'muted') }] : []),
                      { label: say('solo'), icon: 'eye' as const, onPick: () => toggle(track.id, 'solo') },
                      { label: say('lock'), icon: 'lock' as const, onPick: () => toggle(track.id, 'locked') },
                    ] : []),
                    { label: say('closeGaps'), icon: 'ripple', disabled: !clips.length || track.locked, onPick: () => session.edit((p) => closeGaps(p, track.id)) },
                    { label: say('removeTrack'), icon: 'trash', disabled: Boolean(clips.length) || project.tracks.length < 2, onPick: () => session.edit((p) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== track.id) })) },
                  ]} />
                </div>
                <div className="tl-lane" data-track={track.id} onPointerDown={pressLane}>
                  {track.kind === 'video' && session.ready && !session.loading && !project.clips.length && <p className="tl-note">{say('dropHere')}</p>}
                  {clips.map((clip) => {
                    const on = selected.includes(clip.id);
                    const width = Math.max(4, clip.length * scale);
                    const name = clipName(session, clip);
                    const moving = clip.transition.kind !== 'cut' && clip.kind !== 'audio' ? Math.min(clip.transition.length, clip.length) * scale : 0;
                    const asset = clip.mediaId ? session.assets.get(clip.mediaId) : undefined;
                    const times = [...new Set((Object.keys(clip.keys) as Prop[]).flatMap((prop) => clip.keys[prop]!.map((key) => key.t)))].filter((t) => t >= -0.01 && t <= clip.length + 0.01);
                    return (
                      <div key={clip.id} data-clip={clip.id} className={`clip k-${track.kind === 'voice' ? 'sound' : track.kind === 'music' ? 'music' : clip.kind}${on ? ' on' : ''}${clip.enabled ? '' : ' dim'}`} style={{ left: PAD + clip.start * scale, width }} onPointerDown={(e) => pressClip(e, clip)} onDoubleClick={onEdit}>
                        {asset ? <Film clip={clip} asset={asset} width={width} height={height - 6} /> : session.media(clip)?.sample && clip.kind !== 'audio' && <i className="clip-w" style={{ backgroundImage: `url(/sample/${session.media(clip)!.sample}.webp)` }} />}
                        <button type="button" className="clip-b" aria-pressed={on} aria-label={`${name}, ${frameCode(clip.start, fps)}, ${clip.length.toFixed(1)} s`} onClick={(e) => e.detail === 0 && session.select([clip.id], e.shiftKey)}>
                          {width > 34 && <span style={moving && width - moving > 60 ? { marginLeft: moving + 8, maxWidth: width - moving - 12 } : undefined}>{name}{clip.speed !== 1 || clip.speedEnd !== 1 ? ` · ${clip.speed.toFixed(2).replace(/0$/, '')}x` : ''}</span>}
                        </button>
                        {moving > 0 && (
                          <i className="trans" style={{ width: moving }}><b onPointerDown={(e) => pressTransition(e, clip)} title={say('transitionLength')} /></i>
                        )}
                        {(clip.fadeIn > 0 || clip.fadeOut > 0) && clip.kind === 'audio' && <svg className="fades" viewBox={`0 0 ${clip.length} 1`} preserveAspectRatio="none" aria-hidden="true"><path d={`M0 0H${clip.fadeIn}L0 1zM${clip.length} 0H${clip.length - clip.fadeOut}L${clip.length} 1z`} /></svg>}
                        {on && times.map((t) => <i key={t} className="dia" style={{ left: t * scale }} onPointerDown={(e) => (e.stopPropagation(), session.seek(clip.start + t))} />)}
                        {on && !track.locked && (['start', 'end'] as const).map((edge) => (
                          <button key={edge} type="button" className={`edge ${edge}`} aria-label={`${say(edge === 'start' ? 'trimStart' : 'trimEnd')} ${name}`} onPointerDown={(e) => pressEdge(e, clip, edge)} onKeyDown={(e) => keyTrim(e, clip, edge)} />
                        ))}
                      </div>
                    );
                  })}
                  {session.silence?.ids.some((id) => clips.some((c) => c.id === id)) && session.silence.ranges.map((r) => <i key={r.from} className="quiet" style={{ left: PAD + r.from * scale, width: (r.to - r.from) * scale }} />)}
                </div>
              </div>
            );
          })}
          <div className="tl-rest" />
          {session.guide !== null && <i className="snapline" style={{ left: head + PAD + session.guide * scale }} />}
          <Playhead head={head + PAD} scale={scale} onPress={scrub} label={say('playhead')} />
          {marquee && <i className="marquee" style={marquee} />}
        </div>
      </div>
    </section>
  );
}

function TrackSwitch({ icon, text, label, on, main, onClick }: { icon?: IconName; text?: string; label: string; on: boolean; main?: boolean; onClick: () => void }) {
  return <button type="button" className={`tl-t${main ? ' main' : ''}`} aria-label={label} title={label} aria-pressed={on} onClick={onClick}>{icon ? <Icon name={icon} size={16} /> : text}</button>;
}

function Clock({ fps }: { fps: number }) {
  return <>{frameCode(useTime(1 / fps), fps)}</>;
}

function Playhead({ head, scale, onPress, label }: { head: number; scale: number; onPress: (event: Press) => void; label: string }) {
  const session = useSession();
  const time = useTime(0.01);
  const { fps } = session.project.format;
  return (
    <div className="playhead" style={{ transform: `translateX(${head + time * scale}px)` }}>
      <button type="button" role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={Number(totalLength(session.project).toFixed(2))} aria-valuenow={Number(time.toFixed(2))} aria-valuetext={frameCode(time, fps)} onPointerDown={onPress} />
    </div>
  );
}

function Overview({ scale, view, onMove }: { scale: number; view: { from: number; to: number }; onMove: (from: number) => void }) {
  const session = useSession();
  const total = Math.max(1, totalLength(session.project));
  const time = useTime(0.1);
  const node = useRef<HTMLDivElement>(null);
  const span = view.to - view.from;
  const go = (event: { clientX: number }) => {
    const area = node.current!.getBoundingClientRect();
    onMove(clamp(((event.clientX - area.left) / area.width) * total - span / 2, 0, total));
  };
  const list = rows(session.project.tracks);
  return (
    <div ref={node} className="mini" title={session.say('map')} aria-hidden="true" data-scale={scale} onPointerDown={(event) => (event.currentTarget.setPointerCapture(event.pointerId), go(event))} onPointerMove={(event) => event.buttons && go(event)}>
      {session.project.clips.map((c) => {
        const track = list.findIndex((t) => t.id === c.trackId);
        return <i key={c.id} className={`k-${list[track]?.kind === 'voice' ? 'sound' : list[track]?.kind === 'music' ? 'music' : c.kind}`} style={{ left: `${(c.start / total) * 100}%`, width: `${(c.length / total) * 100}%`, top: `${(track / list.length) * 100}%`, height: `${90 / list.length}%` }} />;
      })}
      <b style={{ left: `${clamp(view.from / total, 0, 1) * 100}%`, width: `${clamp(span / total, 0, 1 - clamp(view.from / total, 0, 1)) * 100}%` }} />
      <u style={{ left: `${(time / total) * 100}%` }} />
    </div>
  );
}

export type { Key };
