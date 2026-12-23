/* Following a chosen spot: a small grey patch is searched for in every next picture, and the patch learns slowly as the subject turns. */
import type { Sighting } from './follow.ts';

export type Grey = { data: Float32Array; width: number; height: number };

const HALF = 9;

function patch(image: Grey, x: number, y: number): Float32Array {
  const out = new Float32Array((HALF * 2 + 1) ** 2);
  let i = 0;
  for (let dy = -HALF; dy <= HALF; dy += 1) {
    const row = Math.min(image.height - 1, Math.max(0, y + dy)) * image.width;
    for (let dx = -HALF; dx <= HALF; dx += 1) out[i++] = image.data[row + Math.min(image.width - 1, Math.max(0, x + dx))];
  }
  return out;
}

/** Zero mean and unit length, so a change of light does not look like a change of place. */
function normal(values: Float32Array): Float32Array {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const flat = values.map((v) => v - mean);
  const size = Math.sqrt(flat.reduce((sum, v) => sum + v * v, 0));
  return size > 1e-3 ? flat.map((v) => v / size) : flat.fill(0);
}

export class Tracker {
  private x: number;
  private y: number;
  private first: Float32Array;
  private now: Float32Array;

  /** `x` and `y` are shares of the picture. */
  constructor(image: Grey, x: number, y: number) {
    this.x = Math.round(x * (image.width - 1));
    this.y = Math.round(y * (image.height - 1));
    this.first = normal(patch(image, this.x, this.y));
    this.now = this.first;
  }

  /** Where the spot is in the next picture. The weight is how sure the match is. */
  next(image: Grey, t: number, reach = 22): Sighting {
    let best = { score: -Infinity, x: this.x, y: this.y };
    const look = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
      const seen = normal(patch(image, x, y));
      let one = 0;
      let two = 0;
      for (let i = 0; i < seen.length; i += 1) {
        one += seen[i] * this.now[i];
        two += seen[i] * this.first[i];
      }
      // Near places win a tie: things rarely jump.
      const score = one * 0.6 + two * 0.4 - (Math.hypot(x - this.x, y - this.y) / reach) * 0.06;
      if (score > best.score) best = { score, x, y };
    };
    for (let dy = -reach; dy <= reach; dy += 2) for (let dx = -reach; dx <= reach; dx += 2) look(this.x + dx, this.y + dy);
    const { x, y } = best;
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) if (dx || dy) look(x + dx, y + dy);
    if (best.score > 0.45) {
      this.x = best.x;
      this.y = best.y;
      const seen = normal(patch(image, this.x, this.y));
      this.now = normal(this.now.map((v, i) => v * 0.85 + seen[i] * 0.15));
    }
    return { t, x: this.x / (image.width - 1), y: this.y / (image.height - 1), weight: Math.max(0, best.score) };
  }
}
