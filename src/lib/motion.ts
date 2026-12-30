/* Keyframes, easing, the speed ramp and where a clip sits in the frame at a given moment.
   The last key leaves its value behind, so nothing jumps.
   setValue: Changes a property the way an editor expects: at the playhead when it is animated, for the whole
   clip when not.
   sourceAt: The source second shown `t` seconds into the clip. Runs on past the end, which transitions use.
   clipTimeOf: The moment of the clip that shows a given source second: `sourceAt` the other way round.
   clipBox: The clip's rectangle in frame pixels: centre, size and turn, for drawing and for the handles
   alike.
   alignBox: Pulls a dragged box onto the frame's centre and edges; returns the shift and which guide lines to
   show. */
import type { Clip, Ease, Key, Prop } from './project.ts';

export const EASES: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  hold: () => 0,
};

export function keyValue(keys: Key[], t: number): number {
  if (t <= keys[0].t) return keys[0].v;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const [a, b] = [keys[i], keys[i + 1]];
    if (t < b.t) return a.v + (b.v - a.v) * EASES[a.ease]((t - a.t) / Math.max(1e-6, b.t - a.t));
  }
  return keys[keys.length - 1].v;
}

export function valueAt(clip: Clip, prop: Prop, t: number): number {
  const keys = clip.keys[prop];
  return keys?.length ? keyValue(keys, t) : clip[prop];
}

const NEAR = 0.02;

export function setKey(clip: Clip, prop: Prop, t: number, v: number, ease: Ease = 'inOut'): Clip {
  const old = clip.keys[prop] ?? [];
  const same = old.find((key) => Math.abs(key.t - t) < NEAR);
  const keys = [...old.filter((key) => key !== same), { t: same?.t ?? t, v, ease: same?.ease ?? ease }].sort((a, b) => a.t - b.t);
  return { ...clip, keys: { ...clip.keys, [prop]: keys } };
}

export function removeKey(clip: Clip, prop: Prop, t: number): Clip {
  const old = clip.keys[prop] ?? [];
  const keys = old.filter((key) => Math.abs(key.t - t) >= NEAR);
  const next = { ...clip, keys: { ...clip.keys, [prop]: keys } };
  if (!keys.length) {
    delete next.keys[prop];
    if (old.length) next[prop] = keyValue(old, t);
  }
  return next;
}

export const hasKey = (clip: Clip, prop: Prop, t: number) => Boolean(clip.keys[prop]?.some((key) => Math.abs(key.t - t) < NEAR));

export function setValue(clip: Clip, prop: Prop, value: number, t: number): Clip {
  return clip.keys[prop]?.length ? setKey(clip, prop, t, value) : { ...clip, [prop]: value };
}

export function speedAt(clip: Clip, t: number): number {
  return clip.speed + (clip.speedEnd - clip.speed) * Math.min(1, Math.max(0, t / clip.length));
}

export function sourceAt(clip: Clip, t: number): number {
  const inside = Math.min(Math.max(t, 0), clip.length);
  const ramp = ((clip.speedEnd - clip.speed) * inside * inside) / (2 * clip.length);
  return clip.from + clip.speed * inside + ramp + (t - inside) * (t < 0 ? clip.speed : clip.speedEnd);
}

export function clipTimeOf(clip: Clip, source: number): number {
  const way = source - clip.from;
  const bend = (clip.speedEnd - clip.speed) / (2 * clip.length);
  if (Math.abs(bend) < 1e-9) return way / clip.speed;
  return (-clip.speed + Math.sqrt(Math.max(0, clip.speed * clip.speed + 4 * bend * way))) / (2 * bend);
}

export const sourceSpan = (clip: Clip) => ((clip.speed + clip.speedEnd) / 2) * clip.length;

export type Box = { x: number; y: number; width: number; height: number; rotation: number };

export function clipBox(clip: Clip, t: number, frame: { width: number; height: number }, natural: { width: number; height: number }): Box {
  const width = Math.max(1, natural.width * (1 - clip.crop.l - clip.crop.r));
  const height = Math.max(1, natural.height * (1 - clip.crop.t - clip.crop.b));
  const own = clip.kind === 'text' || clip.kind === 'sticker';
  const ratio = own ? 1 : (clip.fit === 'cover' ? Math.max : Math.min)(frame.width / width, frame.height / height);
  const scale = ratio * valueAt(clip, 'scale', t);
  return {
    x: valueAt(clip, 'x', t) * frame.width,
    y: valueAt(clip, 'y', t) * frame.height,
    width: width * scale,
    height: height * scale,
    rotation: valueAt(clip, 'rotation', t),
  };
}

export function insideBox(box: Box, x: number, y: number): boolean {
  const angle = (-box.rotation * Math.PI) / 180;
  const [dx, dy] = [x - box.x, y - box.y];
  return Math.abs(dx * Math.cos(angle) - dy * Math.sin(angle)) <= box.width / 2 && Math.abs(dx * Math.sin(angle) + dy * Math.cos(angle)) <= box.height / 2;
}

export function alignBox(box: Box, frame: { width: number; height: number }, reach: number) {
  const turned = Math.abs(Math.sin((box.rotation * Math.PI) / 180)) > 0.01;
  const pull = (centre: number, half: number, size: number) => {
    const options = [{ at: size / 2, by: size / 2 - centre }, ...(turned ? [] : [{ at: 0, by: half - centre }, { at: size, by: size - half - centre }])];
    const best = options.sort((a, b) => Math.abs(a.by) - Math.abs(b.by))[0];
    return Math.abs(best.by) <= reach ? best : null;
  };
  const h = pull(box.x, box.width / 2, frame.width);
  const v = pull(box.y, box.height / 2, frame.height);
  return { dx: h?.by ?? 0, dy: v?.by ?? 0, lineX: h?.at ?? null, lineY: v?.at ?? null };
}

export type Hold = { x: number; y: number; width: number; height: number; rotation: number; grips: { name: 'nw' | 'ne' | 'sw' | 'se'; x: number; y: number }[]; spin: { x: number; y: number } };

export function holdOf(box: Box, frame: { width: number; height: number }, reach = 24): Hold {
  const turn = (box.rotation * Math.PI) / 180;
  const at = (dx: number, dy: number) => ({ x: box.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: box.y + dx * Math.sin(turn) + dy * Math.cos(turn) });
  const keep = (value: number, end: number) => Math.min(end, Math.max(0, value));
  const inside = (spot: { x: number; y: number }) => ({ x: keep(spot.x, frame.width), y: keep(spot.y, frame.height) });
  const [w, h] = [box.width / 2, box.height / 2];
  const grips = ([['nw', -w, -h], ['ne', w, -h], ['sw', -w, h], ['se', w, h]] as const).map(([name, dx, dy]) => ({ name, ...inside(at(dx, dy)) }));
  const above = at(0, -h - reach);
  const below = at(0, h + reach);
  const free = (spot: { x: number; y: number }) => spot.x >= 0 && spot.x <= frame.width && spot.y >= 10 - reach && spot.y <= frame.height + reach - 10;
  const middle = inside(at(0, -h));
  const spin = free(above) ? above : free(below) ? below : { x: middle.x, y: Math.min(frame.height, middle.y + reach) };
  if (Math.abs(box.rotation % 180) > 0.01) return { x: box.x - w, y: box.y - h, width: box.width, height: box.height, rotation: box.rotation, grips, spin };
  const [left, top, right, bottom] = [keep(box.x - w, frame.width), keep(box.y - h, frame.height), keep(box.x + w, frame.width), keep(box.y + h, frame.height)];
  return { x: left, y: top, width: right - left, height: bottom - top, rotation: 0, grips, spin };
}
