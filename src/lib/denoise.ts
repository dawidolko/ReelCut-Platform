/* Noise reduction by spectrum: the quiet moments show what the room sounds like, and that much is taken off everywhere. */

const SIZE = 1024;
const HOP = 256;

/** In-place complex FFT of a power-of-two size. */
export function fft(re: Float32Array, im: Float32Array, inverse = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const turn = ((inverse ? 2 : -2) * Math.PI) / size;
    for (let k = 0; k < half; k += 1) {
      const [c, s] = [Math.cos(turn * k), Math.sin(turn * k)];
      for (let i = k; i < n; i += size) {
        const j = i + half;
        const tr = re[j] * c - im[j] * s;
        const ti = re[j] * s + im[j] * c;
        re[j] = re[i] - tr;
        im[j] = im[i] - ti;
        re[i] += tr;
        im[i] += ti;
      }
    }
  }
}

/** How much to take off and how quiet the leftover noise may become, by strength. */
const STRENGTH = { 1: { over: 1.4, floor: 0.4 }, 2: { over: 2.2, floor: 0.18 }, 3: { over: 3.2, floor: 0.07 } } as const;

export function denoise(input: Float32Array, strength: 1 | 2 | 3, onProgress?: (share: number) => void): Float32Array {
  const { over, floor } = STRENGTH[strength];
  const bins = SIZE / 2 + 1;
  const window = Float32Array.from({ length: SIZE }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE)));
  const frames = Math.ceil(input.length / HOP) + 3;
  const re = new Float32Array(SIZE);
  const im = new Float32Array(SIZE);
  const load = (frame: number) => {
    const at = (frame - 3) * HOP;
    for (let i = 0; i < SIZE; i += 1) re[i] = (input[at + i] ?? 0) * window[i];
    im.fill(0);
    fft(re, im);
  };
  // What the room sounds like: the average spectrum of the quietest tenth of the recording.
  const step = Math.max(1, Math.floor(frames / 1500));
  const sampled: { frame: number; energy: number }[] = [];
  for (let frame = 3; frame < frames - 3; frame += step) {
    let energy = 0;
    const at = (frame - 3) * HOP;
    for (let i = 0; i < SIZE; i += 4) energy += (input[at + i] ?? 0) ** 2;
    if (energy > 1e-9) sampled.push({ frame, energy });
  }
  sampled.sort((a, b) => a.energy - b.energy);
  const quiet = sampled.slice(0, Math.max(4, Math.ceil(sampled.length * 0.1)));
  if (!quiet.length) return input.slice();
  const noise = new Float32Array(bins);
  for (const { frame } of quiet) {
    load(frame);
    for (let k = 0; k < bins; k += 1) noise[k] += (re[k] * re[k] + im[k] * im[k]) / quiet.length;
  }
  const out = new Float32Array(input.length);
  const gain = new Float32Array(bins).fill(1);
  const raw = new Float32Array(bins);
  for (let frame = 0; frame < frames; frame += 1) {
    load(frame);
    for (let k = 0; k < bins; k += 1) {
      const power = re[k] * re[k] + im[k] * im[k];
      raw[k] = Math.max(floor, Math.sqrt(Math.max(0, 1 - (over * noise[k]) / Math.max(1e-12, power))));
    }
    for (let k = 0; k < bins; k += 1) {
      // Neighbours in pitch and time are averaged, otherwise single bins blink and sound like water.
      const smooth = (raw[Math.max(0, k - 2)] + raw[Math.max(0, k - 1)] + raw[k] * 2 + raw[Math.min(bins - 1, k + 1)] + raw[Math.min(bins - 1, k + 2)]) / 6;
      gain[k] += (smooth - gain[k]) * (smooth > gain[k] ? 0.7 : 0.25);
      re[k] *= gain[k];
      im[k] *= gain[k];
      if (k > 0 && k < SIZE / 2) {
        re[SIZE - k] = re[k];
        im[SIZE - k] = -im[k];
      }
    }
    fft(re, im, true);
    const at = (frame - 3) * HOP;
    // Four overlapping squared windows add up to two.
    for (let i = 0; i < SIZE; i += 1) if (at + i >= 0 && at + i < out.length) out[at + i] += (re[i] * window[i]) / SIZE / 2;
    if (onProgress && frame % 400 === 0) onProgress(frame / frames);
  }
  return out;
}
