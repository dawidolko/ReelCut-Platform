/* Automatic reframing: finds where things move, smooths the path and turns it into position keys. */
import { clamp, type Key } from './project.ts';

export type Sighting = { t: number; x: number; y: number; weight: number };

/** Centre of change between two small grey pictures, 0..1, weighted by how much changed. */
export function motionCentre(before: Uint8ClampedArray, after: Uint8ClampedArray, width: number, height: number): { x: number; y: number; weight: number } {
  let [sum, sx, sy] = [0, 0, 0];
  const diffs = new Float32Array(width * height);
  let mean = 0;
  for (let i = 0; i < diffs.length; i += 1) {
    diffs[i] = Math.abs(after[i] - before[i]);
    mean += diffs[i];
  }
  mean /= diffs.length;
  // Whatever changes everywhere is light or camera shake: only what stands out counts.
  for (let i = 0; i < diffs.length; i += 1) {
    const d = Math.max(0, diffs[i] - mean * 2 - 4);
    sum += d;
    sx += d * ((i % width) + 0.5);
    sy += d * (Math.floor(i / width) + 0.5);
  }
  return sum > 0 ? { x: sx / sum / width, y: sy / sum / height, weight: sum / diffs.length } : { x: 0.5, y: 0.5, weight: 0 };
}

/** Weighted average over a second and a half, so the frame drifts instead of twitching. */
export function smoothPath(path: Sighting[], reach = 0.75): Sighting[] {
  return path.map((point) => {
    let [w, x, y] = [1e-6, 0.5 * 1e-6, 0.5 * 1e-6];
    for (const other of path) {
      const k = other.weight * Math.max(0, 1 - Math.abs(other.t - point.t) / reach);
      w += k;
      x += other.x * k;
      y += other.y * k;
    }
    return { ...point, x: x / w, y: y / w };
  });
}

/** Keys for one axis: `spare` is how far, in frame shares, the picture can move before an edge shows. */
export function followKeys(path: Sighting[], axis: 'x' | 'y', pictureShare: number): Key[] {
  const spare = Math.max(0, (pictureShare - 1) / 2);
  const all = smoothPath(path).map((p) => ({ t: p.t, v: 0.5 + clamp((0.5 - p[axis]) * pictureShare, -spare, spare), ease: 'linear' as const }));
  // Points on a straight line say nothing new.
  return all.filter((key, i) => {
    const [a, b] = [all[i - 1], all[i + 1]];
    if (!a || !b) return true;
    return Math.abs(a.v + ((b.v - a.v) * (key.t - a.t)) / (b.t - a.t) - key.v) > 0.004;
  });
}
