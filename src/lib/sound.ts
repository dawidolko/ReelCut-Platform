/* Loudness over time: fades, volume keys, the noise gate and music ducking, as plain curves both preview and export use. */
import { clamp, type Clip, type Project } from './project.ts';
import { sourceAt, valueAt } from './motion.ts';
import { audible, endOf } from './timeline.ts';
import { WINDOW } from './silence.ts';

/** Gain points per second. */
export const CURVE_RATE = 50;

export const fromDb = (db: number) => 10 ** (db / 20);

/** Attack is quick and release slow, so a gate or a duck does not chatter between words. */
function follow(target: Float32Array, attack: number, release: number): Float32Array {
  const out = new Float32Array(target.length);
  let value = target[0] ?? 1;
  for (let i = 0; i < target.length; i += 1) {
    const step = 1 / CURVE_RATE / (target[i] < value ? attack : release);
    value += clamp(target[i] - value, -step, step);
    out[i] = value;
  }
  return out;
}

/** 0..1 where 1 means the voice clips are speaking, over the whole timeline. */
export function speechCurve(project: Project, levels: Map<string, Float32Array>, seconds: number): Float32Array {
  const out = new Float32Array(Math.ceil(seconds * CURVE_RATE) + 1);
  const voices = project.tracks.filter((t) => (t.kind === 'voice' || t.kind === 'video') && audible(project, t)).map((t) => t.id);
  for (const clip of project.clips) {
    const loud = clip.mediaId ? levels.get(clip.mediaId) : undefined;
    if (!loud || !clip.enabled || !voices.includes(clip.trackId)) continue;
    for (let i = Math.floor(clip.start * CURVE_RATE); i < endOf(clip) * CURVE_RATE && i < out.length; i += 1) {
      const level = loud[Math.floor(sourceAt(clip, i / CURVE_RATE - clip.start) / WINDOW)] ?? 0;
      if (level * clip.volume > 0.018) out[i] = 1;
    }
  }
  // Short gaps between words count as speech.
  const hold = Math.round(0.35 * CURVE_RATE);
  let last = -Infinity;
  for (let i = 0; i < out.length; i += 1) {
    if (out[i]) last = i;
    else if (i - last <= hold) out[i] = 0.99;
  }
  return out;
}

export function duckCurve(speech: Float32Array, db: number): Float32Array {
  const low = fromDb(-db);
  return follow(speech.map((v) => (v > 0 ? low : 1)), 0.12, 0.6);
}

/** The gain of a clip from its first to its last moment. */
export function gainCurve(clip: Clip, levels: Float32Array | null | undefined, duck: Float32Array | null): Float32Array {
  const count = Math.max(2, Math.ceil(clip.length * CURVE_RATE) + 1);
  const at = (i: number) => (i / (count - 1)) * clip.length;
  let gate: Float32Array | null = null;
  if (clip.gate !== null && levels) {
    const limit = fromDb(clip.gate);
    const open = Float32Array.from({ length: count }, (_, i) => {
      const from = Math.floor(sourceAt(clip, at(i)) / WINDOW);
      for (let j = from - 2; j <= from + 3; j += 1) if ((levels[j] ?? 0) >= limit) return 1;
      return 0;
    });
    gate = follow(open, 0.12, 0.03);
  }
  // A few milliseconds of fade on every edge stops cuts from clicking.
  const fadeIn = Math.max(0.005, clip.fadeIn);
  const fadeOut = Math.max(0.005, clip.fadeOut);
  return Float32Array.from({ length: count }, (_, i) => {
    const t = at(i);
    const fade = clamp(Math.min(t / fadeIn, (clip.length - t) / fadeOut), 0, 1);
    const under = duck ? (duck[Math.min(duck.length - 1, Math.round((clip.start + t) * CURVE_RATE))] ?? 1) : 1;
    return Math.max(0, valueAt(clip, 'volume', t)) * fade * under * (gate ? gate[i] : 1);
  });
}

/** The part of a curve from `skip` seconds on, never shorter than the two points Web Audio wants. */
export function curveFrom(curve: Float32Array, length: number, skip: number): Float32Array {
  const first = clamp(Math.round((skip / length) * (curve.length - 1)), 0, curve.length - 2);
  return curve.slice(first);
}
