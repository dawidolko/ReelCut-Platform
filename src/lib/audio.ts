/* Sound maths on raw samples: speed change that keeps pitch, waveform peaks and beats. */

export type Sound = { channels: Float32Array[]; sampleRate: number };

/** Loudest absolute value in each of `buckets` slices between two times. */
export function peaks(samples: Float32Array, sampleRate: number, from: number, to: number, buckets: number): number[] {
  const first = Math.max(0, Math.floor(from * sampleRate));
  const span = Math.max(1, Math.floor((to - from) * sampleRate));
  return Array.from({ length: buckets }, (_, index) => {
    const a = first + Math.floor((index * span) / buckets);
    const b = Math.min(samples.length, first + Math.floor(((index + 1) * span) / buckets));
    const step = Math.max(1, Math.floor((b - a) / 200));
    let max = 0;
    for (let i = a; i < b; i += step) max = Math.max(max, Math.abs(samples[i]));
    return max;
  });
}

/**
 * Time stretch by overlapping 40 ms grains, so faster speech is not higher speech.
 * With `rateEnd` the speed changes evenly from one value to the other.
 */
export function stretch(input: Float32Array, rate: number, sampleRate: number, rateEnd = rate): Float32Array {
  if (Math.abs(rate - 1) < 0.001 && Math.abs(rateEnd - 1) < 0.001) return input;
  const grain = Math.max(32, Math.round(sampleRate * 0.04));
  const hop = Math.floor(grain / 2);
  const out = new Float32Array(Math.max(0, Math.round(input.length / ((rate + rateEnd) / 2))));
  const reach = Math.round(sampleRate * 0.008);
  let previous = -hop;
  for (let at = 0; at < out.length; at += hop) {
    const ideal = Math.round(at * rate + ((rateEnd - rate) * at * at) / (2 * out.length));
    // Each grain starts where its wave best continues the last one, which avoids a warbling voice.
    let source = ideal;
    let best = -Infinity;
    for (let shift = -reach; at > 0 && shift <= reach; shift += 4) {
      let score = 0;
      for (let i = 0; i < hop; i += 8) score += (input[ideal + shift + i] ?? 0) * (input[previous + hop + i] ?? 0);
      if (score > best) {
        best = score;
        source = ideal + shift;
      }
    }
    previous = source;
    for (let i = 0; i < grain && at + i < out.length; i += 1) {
      // Triangular windows at half overlap add up to one.
      const window = at === 0 && i < hop ? 1 : i < hop ? i / hop : (grain - i) / hop;
      out[at + i] += (input[source + i] ?? 0) * window;
    }
  }
  return out;
}

/** Sudden rises in loudness, at least a third of a second apart. */
export function beats(samples: Float32Array, sampleRate: number): number[] {
  const step = Math.round(sampleRate * 0.01);
  const energy: number[] = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j += 1) sum += samples[j] * samples[j];
    energy.push(Math.sqrt(sum / step));
  }
  const rise = energy.map((value, i) => Math.max(0, value - (energy[i - 1] ?? 0)));
  const out: number[] = [];
  for (let i = 0; i < rise.length; i += 1) {
    const window = rise.slice(Math.max(0, i - 50), i + 50);
    const mean = window.reduce((sum, value) => sum + value, 0) / window.length;
    const peak = rise[i] > 0.02 && rise[i] > mean * 3 && rise[i] >= Math.max(...rise.slice(Math.max(0, i - 8), i + 9));
    const time = (i * step) / sampleRate;
    if (peak && time - (out.at(-1) ?? -1) >= 0.33) out.push(time);
  }
  return out;
}
