'use client';

/* The picture: the live canvas and, on top of it, the frame of the selected clip with its handles and guide lines.
   density: The preview is drawn no larger than it is seen, which is what keeps playback smooth.
   hold: The frame and its handles stay inside the picture, also when the clip is larger than it or turned.
   waiting: Until a sample shot has arrived, its still stands where the shot will be.
   clip: The press is turned into a place in the footage itself, so it means the same after the frame moves. */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { alignBox, holdOf, insideBox, setValue, valueAt, type Box } from '@/lib/motion';
import { SAFE } from '@/lib/caption-styles';
import { frameSize, clamp, type Clip } from '@/lib/project';
import { isLocked, totalLength } from '@/lib/timeline';
import { Button } from '@/ui/ui';
import { Icon } from '@/ui/Icon';
import { boxOf, layersAt } from './engine/compose';
import { useSession, useTime } from './session';

export function Stage({ onFiles, onTidy, onTour }: { onFiles: () => void; onTidy?: () => void; onTour?: () => void }) {
  const session = useSession();
  const { project, say } = session;
  const room = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [lines, setLines] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const time = useTime(0.03);
  const frame = frameSize(project);

  useLayoutEffect(() => {
    const node = room.current!;
    const fit = () => {
      const scale = Math.min(node.clientWidth / frame.width, node.clientHeight / frame.height);
      setSize({ width: Math.floor(frame.width * scale), height: Math.floor(frame.height * scale) });
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(node);
    return () => watch.disconnect();
  }, [frame.width, frame.height]);

  useEffect(() => {
    session.show(canvas.current);
    return () => session.show(null);
  }, [session]);
  useEffect(() => session.draw(), [session, size]);

  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const density = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const shrink = size.width ? Math.min(1, (size.width * density) / frame.width) : 1;

  const clip = session.clips.length === 1 && session.clips[0].kind !== 'audio' ? session.clips[0] : null;
  const inView = clip && !session.player.playing && time >= clip.start - 0.02 && time <= clip.start + clip.length + 0.02 && !isLocked(project, clip);
  const box = clip && inView && size.width ? boxOf(project, clip, time, size) : null;

  const hold = box && holdOf(box, size, coarse ? 30 : 24);

  const drag = (event: ReactPointerEvent, target: Clip, mode: 'move' | 'scale' | 'rotate') => {
    event.preventDefault();
    event.stopPropagation();
    const at = session.time - target.start;
    const area = canvas.current!.getBoundingClientRect();
    const first = boxOf(project, target, session.time, size);
    const from = { x: event.clientX - area.left, y: event.clientY - area.top };
    const tag = `${mode}-${target.id}-${event.pointerId}-${event.timeStamp}`;
    const startScale = valueAt(target, 'scale', at);
    const change = (next: Clip) => session.edit((p) => ({ ...p, clips: p.clips.map((c) => (c.id === target.id ? next : c)) }), tag);
    const move = (e: PointerEvent) => {
      const here = { x: e.clientX - area.left, y: e.clientY - area.top };
      const now = session.project.clips.find((c) => c.id === target.id);
      if (!now) return;
      if (mode === 'move') {
        const moved: Box = { ...first, x: first.x + here.x - from.x, y: first.y + here.y - from.y };
        const pull = e.altKey ? { dx: 0, dy: 0, lineX: null, lineY: null } : alignBox(moved, size, 7);
        setLines({ x: pull.lineX, y: pull.lineY });
        change(setValue(setValue(now, 'x', (moved.x + pull.dx) / size.width, at), 'y', (moved.y + pull.dy) / size.height, at));
      } else if (mode === 'scale') {
        const ratio = Math.hypot(here.x - first.x, here.y - first.y) / Math.max(1, Math.hypot(from.x - first.x, from.y - first.y));
        change(setValue(now, 'scale', clamp(startScale * ratio, 0.05, 8), at));
      } else {
        const turn = (Math.atan2(here.y - first.y, here.x - first.x) * 180) / Math.PI + 90;
        const near = Math.round(turn / 45) * 45;
        const angle = Math.abs(turn - near) < 4 ? near : Math.round(turn);
        change(setValue(now, 'rotation', ((angle + 540) % 360) - 180, at));
      }
    };
    const up = () => {
      setLines({ x: null, y: null });
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  };

  const press = (event: ReactPointerEvent) => {
    if (session.player.playing) return session.pause();
    const area = canvas.current!.getBoundingClientRect();
    const [x, y] = [event.clientX - area.left, event.clientY - area.top];
    if (session.aim) {
      const clip = session.clips.find((c) => c.kind === 'video');
      const { aim } = session;
      session.set({ aim: null });
      if (!clip) return;
      const spot = boxOf(project, clip, session.time, size);
      const turn = (-spot.rotation * Math.PI) / 180;
      const [dx, dy] = [x - spot.x, y - spot.y];
      const across = 0.5 + (dx * Math.cos(turn) - dy * Math.sin(turn)) / spot.width;
      const down = 0.5 + (dx * Math.sin(turn) + dy * Math.cos(turn)) / spot.height;
      const { crop } = clip;
      return aim.pick(clamp(crop.l + (clip.flip ? 1 - across : across) * (1 - crop.l - crop.r), 0, 1), clamp(crop.t + down * (1 - crop.t - crop.b), 0, 1));
    }
    const hit = layersAt(project, session.time).reverse().find(({ clip: c }) => !isLocked(project, c) && insideBox(boxOf(project, c, session.time, size), x, y))?.clip;
    session.select(hit ? [hit.id] : []);
    if (hit) drag(event, hit, 'move');
  };

  const nudge = (event: React.KeyboardEvent) => {
    const step = event.shiftKey ? 0.05 : 0.005;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!by || !clip) return;
    event.preventDefault();
    event.stopPropagation();
    const t = session.time - clip.start;
    session.editClips((c) => setValue(setValue(c, 'x', valueAt(c, 'x', t) + by[0], t), 'y', valueAt(c, 'y', t) + by[1], t), 'nudge');
  };

  const waiting = session.loading > 0 && size.width > 0 ? layersAt(project, time).flatMap(({ clip: c }) => {
    const media = session.media(c);
    return media?.sample && media.kind !== 'audio' && !c.chroma && !session.assets.has(media.id) ? [{ id: c.id, picture: media.sample, at: boxOf(project, c, time, size) }] : [];
  }) : [];
  const safe = session.safe === 'none' ? null : SAFE[session.safe];
  const empty = session.ready && totalLength(project) === 0 && !session.loading;
  return (
    <div className="stage">
      <div className="stage-room" ref={room}>
        <div className="stage-frame" data-aim={session.aim ? true : undefined} style={size} onPointerDown={press}>
          <canvas ref={canvas} width={Math.max(2, Math.round(frame.width * shrink))} height={Math.max(2, Math.round(frame.height * shrink))} role="img" aria-label={say('preview')} />
          {waiting.length > 0 && <div className="hold-in">{waiting.map(({ id, picture, at }) => <img key={id} className="wait" src={`/sample/${picture}.webp`} alt="" style={{ width: at.width, height: at.height, left: at.x - at.width / 2, top: at.y - at.height / 2 }} />)}</div>}
          {safe && <div className="safe" style={{ top: `${safe[0] * 100}%`, right: `${safe[1] * 100}%`, bottom: `${safe[2] * 100}%`, left: `${safe[3] * 100}%` }} />}
          {lines.x !== null && <i className="guide" style={{ left: lines.x, top: 0, bottom: 0, width: 1 }} />}
          {lines.y !== null && <i className="guide" style={{ top: lines.y, left: 0, right: 0, height: 1 }} />}
          {session.aim && <p className="aim" role="status">{say(session.aim.name)}</p>}
          {hold && clip && !session.aim && (
            <>
              <div className="hold-in">
                <div className="hold" role="group" tabIndex={0} aria-label={`${say('selectedOn')}: ${clip.text?.text || session.media(clip)?.name || (clip.sticker ? say(`x_${clip.sticker}`) : '')}`} style={{ width: hold.width, height: hold.height, transform: `translate(${hold.x}px, ${hold.y}px) rotate(${hold.rotation}deg)` }} onPointerDown={(e) => drag(e, clip, 'move')} onKeyDown={nudge} />
              </div>
              {hold.grips.map((grip) => <i key={grip.name} className={`grab at-${grip.name}`} style={{ left: grip.x, top: grip.y }} title={say('resize')} onPointerDown={(e) => drag(e, clip, 'scale')} />)}
              <i className="grab spin-h" style={{ left: hold.spin.x, top: hold.spin.y }} title={say('turn')} onPointerDown={(e) => drag(e, clip, 'rotate')}><Icon name="rotate" size={14} /></i>
            </>
          )}
        </div>
        {empty && (
          <div className="blank">
            <h2>{say('emptyTitle')}</h2>
            <p>{say('dropHere')}. {say('dropNote')}</p>
            <div>
              {onTidy && <Button look="main" size={44} icon="wand" onClick={onTidy}>{say('tidy')}</Button>}
              <Button size={44} icon="plus" onClick={onFiles}>{say('import')}</Button>
            </div>
            {onTour && <button type="button" className="blank-t" onClick={onTour}><img src="/sample/count.webp" alt="" width="512" height="288" /><span><b>{say('tour')}</b>{say('tourLead')}</span><Icon name="arrow" /></button>}
            <div className="blank-two">
              {([['film', 'canal', 'openTrailer'], [true, 'climb', 'openSample'], ['green', 'presenter', 'openGreen']] as const).map(([which, picture, label]) => (
                <button key={label} type="button" className="blank-s" onClick={() => void session.begin(which)}><img src={`/sample/${picture}.webp`} alt="" width="512" height="288" /><b>{say(label)}</b><Icon name="arrow" /></button>
              ))}
            </div>
          </div>
        )}
        {session.loading > 0 && <p className="busy" role="status"><i className="spin" />{say('opening')}</p>}
      </div>
    </div>
  );
}
