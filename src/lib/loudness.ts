/* Loudness by the broadcast rule (ITU-R BS.1770): measuring in LUFS, the gain to a target, and a limiter that keeps peaks under the ceiling. */

type Biquad = [b0: number, b1: number, b2: number, a1: number, a2: number];

/** The two filters of the K curve, computed for any sample rate. */
function kFilters(rate: number): [Biquad, Biquad] {
  const shelf = (): Biquad => {
    const [f, gain, q] = [1681.974450955533, 3.999843853973347, 0.7071752369554196];
    const k = Math.tan((Math.PI * f) / rate);
    const vh = 10 ** (gain / 20);
    const vb = vh ** 0.4996667741545416;
    const a0 = 1 + k / q + k * k;
    return [(vh + (vb * k) / q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  };
  const pass = (): Biquad => {
    const [f, q] = [38.13547087602444, 0.5003270373238773];
    const k = Math.tan((Math.PI * f) / rate);
    const a0 = 1 + k / q + k * k;
    return [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  };
  return [shelf(), pass()];
}

/** Energy of 400 ms blocks, four per overlap, summed over channels. */
function blocks(channels: Float32Array[], rate: number): number[] {
  const hop = Math.round(rate * 0.1);
  const count = Math.floor((channels[0]?.length ?? 0) / hop);
  const steps = new Float64Array(count);
  for (const samples of channels) {
    const [one, two] = kFilters(rate);
    let [x1, x2, y1, y2, z1, z2] = [0, 0, 0, 0, 0, 0];
    for (let step = 0; step < count; step += 1) {
      let sum = 0;
      for (let i = step * hop; i < (step + 1) * hop; i += 1) {
        const x = samples[i];
        const y = one[0] * x + one[1] * x1 + one[2] * x2 - one[3] * y1 - one[4] * y2;
        const z = y * two[0] + y1 * two[1] + y2 * two[2] - two[3] * z1 - two[4] * z2;
        [x2, x1, y2, y1, z2, z1] = [x1, x, y1, y, z1, z];
        sum += z * z;
      }
      steps[step] += sum / hop;
    }
  }
  const out: number[] = [];
  for (let i = 0; i + 4 <= count; i += 1) out.push((steps[i] + steps[i + 1] + steps[i + 2] + steps[i + 3]) / 4);
  return out;
}

const toLufs = (energy: number) => -0.691 + 10 * Math.log10(energy);
const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;

/** Integrated loudness in LUFS, or null for silence. One channel counts as the same sound in both ears. */
export function loudnessOf(channels: Float32Array[], rate: number): number | null {
  const all = blocks(channels.length === 1 ? [channels[0], channels[0]] : channels, rate).filter((e) => e > 0 && toLufs(e) > -70);
  if (!all.length) return null;
  const gate = toLufs(mean(all)) - 10;
  const kept = all.filter((e) => toLufs(e) > gate);
  return kept.length ? toLufs(mean(kept)) : null;
}

/** Brings the sound to a loudness. Peaks that would go over the ceiling are turned down smoothly, 5 ms ahead. */
export function level(channels: Float32Array[], rate: number, target: number, ceiling = -1): { gain: number; before: number | null } {
  const before = loudnessOf(channels, rate);
  if (before === null) return { gain: 1, before };
  // Silence with a cough in it should not be raised without end.
  const gain = Math.min(10 ** (24 / 20), 10 ** ((target - before) / 20));
  limit(channels, rate, gain, 10 ** (ceiling / 20));
  return { gain, before };
}

function limit(channels: Float32Array[], rate: number, gain: number, top: number): void {
  const length = channels[0].length;
  const ahead = Math.max(1, Math.round(rate * 0.005));
  const release = 1 - Math.exp(-1 / (rate * 0.08));
  const need = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    let peak = 0;
    for (const c of channels) peak = Math.max(peak, Math.abs(c[i]));
    need[i] = Math.min(1, top / Math.max(1e-9, peak * gain));
  }
  // The lowest value in the window ahead, kept in a queue so that the cost does not grow with the window.
  const queue = new Int32Array(length);
  let [head, end] = [0, 0];
  let now = 1;
  for (let i = -ahead; i < length; i += 1) {
    const next = i + ahead;
    if (next < length) {
      while (end > head && need[queue[end - 1]] >= need[next]) end -= 1;
      queue[end++] = next;
    }
    if (i < 0) continue;
    while (queue[head] < i) head += 1;
    const wanted = need[queue[head]];
    now = wanted < now ? Math.max(wanted, now - (now - wanted) / Math.max(1, queue[head] - i + 1)) : now + (wanted - now) * release;
    for (const c of channels) c[i] = Math.max(-top, Math.min(top, c[i] * gain * now));
  }
}
