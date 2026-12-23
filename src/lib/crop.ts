/* The output frame: its size, where it sits on the source, and how it pans between keyframes. */
import { ASPECTS, DEFAULT_FRAMING, clamp, type Format, type Framing, type Keyframe } from './project.ts';

export function outputSize(format: Format, sourceWidth: number, sourceHeight: number): { width: number; height: number } {
  const source = sourceWidth > 0 && sourceHeight > 0 ? sourceWidth / sourceHeight : 16 / 9;
  const ratio = ASPECTS[format.aspect] ?? source;
  // The resolution names the short edge, the way platforms do: 1080 vertical is 1080x1920.
  const short = format.resolution;
  const width = ratio >= 1 ? short * ratio : short;
  const height = ratio >= 1 ? short : short / ratio;
  // Even dimensions keep encoders happy.
  const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);
  return { width: even(width), height: even(height) };
}

export function framingAt(keys: Keyframe[], time: number): Framing {
  if (!keys.length) return DEFAULT_FRAMING;
  if (time <= keys[0].t) return keys[0];
  const next = keys.findIndex((key) => key.t >= time);
  if (next < 0) return keys[keys.length - 1];
  const a = keys[next - 1];
  const b = keys[next];
  const linear = (time - a.t) / Math.max(1e-6, b.t - a.t);
  const eased = linear * linear * (3 - 2 * linear);
  const mix = (from: number, to: number) => from + (to - from) * eased;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), zoom: mix(a.zoom, b.zoom) };
}

/** Writes a framing at `time`, replacing a keyframe that is within a quarter of a second. */
export function setKey(keys: Keyframe[], time: number, framing: Framing): Keyframe[] {
  const rest = keys.filter((key) => Math.abs(key.t - time) > 0.25);
  return [...rest, { t: time, x: framing.x, y: framing.y, zoom: framing.zoom }].sort((a, b) => a.t - b.t);
}

export function sourceRect(sourceWidth: number, sourceHeight: number, outRatio: number, framing: Framing) {
  const wider = sourceWidth / sourceHeight > outRatio;
  const zoom = Math.max(1, framing.zoom);
  const sw = (wider ? sourceHeight * outRatio : sourceWidth) / zoom;
  const sh = (wider ? sourceHeight : sourceWidth / outRatio) / zoom;
  return {
    sx: clamp(framing.x * sourceWidth - sw / 2, 0, sourceWidth - sw),
    sy: clamp(framing.y * sourceHeight - sh / 2, 0, sourceHeight - sh),
    sw,
    sh,
  };
}
