/* Sound maths on raw samples: speed change that keeps pitch, the export mix, waveform peaks and beats. */
import { clamp } from './project.ts';
import { layout, totalLength } from './timeline.ts';
import type { Adjust, Music, Piece } from './project.ts';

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

/** Time stretch by overlapping 40 ms grains, so faster speech is not higher speech. */
export function stretch(input: Float32Array, rate: number, sampleRate: number): Float32Array {
  if (Math.abs(rate - 1) < 0.001) return input;
  const grain = Math.max(32, Math.round(sampleRate * 0.04));
  const hop = Math.floor(grain / 2);
  const out = new Float32Array(Math.max(0, Math.round(input.length / rate)));
  const reach = Math.round(sampleRate * 0.008);
  let previous = -hop;
  for (let at = 0; at < out.length; at += hop) {
    const ideal = Math.round(at * rate);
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

function addInto(target: Float32Array, source: Float32Array, at: number, gain: (i: number) => number, ratio: number) {
  for (let i = Math.max(0, -at); at + i < target.length; i += 1) {
    const position = i * ratio;
    const index = Math.floor(position);
    if (index >= source.length) break;
    const next = source[Math.min(source.length - 1, index + 1)];
    target[at + i] += (source[index] + (next - source[index]) * (position - index)) * gain(i);
  }
}

/** The soundtrack of the finished video: every kept piece in place, then the music with its fades. */
export function mixDown(
  pieces: Piece[],
  sounds: Map<string, Sound>,
  music: Music | null,
  adjust: Adjust,
  sampleRate = 48000,
): Float32Array[] {
  const segments = layout(pieces);
  const length = Math.round(totalLength(segments) * sampleRate);
  const out = [new Float32Array(length), new Float32Array(length)];
  const volume = adjust.muted ? 0 : adjust.volume;

  segments.forEach((segment, index) => {
    const sound = sounds.get(segment.piece.mediaId);
    if (!sound || volume === 0) return;
    const { piece } = segment;
    const next = segments[index + 1];
    const count = Math.round((segment.end - segment.start) * sampleRate);
    // A few milliseconds of fade on every edge stops cuts from clicking.
    const edge = Math.round(0.004 * sampleRate);
    const fadeIn = Math.max(edge, Math.round(segment.blend * (segment.overlap ? 1 : 0.5) * sampleRate));
    const fadeOut = Math.max(edge, Math.round((next ? next.blend * (next.overlap ? 1 : 0.5) : 0) * sampleRate));
    for (let c = 0; c < 2; c += 1) {
      const channel = sound.channels[Math.min(c, sound.channels.length - 1)];
      const cut = channel.subarray(Math.floor(piece.from * sound.sampleRate), Math.ceil(piece.to * sound.sampleRate));
      const paced = stretch(cut, piece.speed, sound.sampleRate).subarray(0, Math.ceil((count * sound.sampleRate) / sampleRate));
      addInto(
        out[c],
        paced,
        Math.round(segment.start * sampleRate),
        (i) => volume * clamp(Math.min(i / fadeIn, (count - i) / fadeOut), 0, 1),
        sound.sampleRate / sampleRate,
      );
    }
  });

  const track = music && sounds.get(music.mediaId);
  if (music && track) {
    const total = length / sampleRate;
    for (let c = 0; c < 2; c += 1) {
      const channel = track.channels[Math.min(c, track.channels.length - 1)];
      addInto(
        out[c],
        channel.subarray(Math.floor(music.offset * track.sampleRate)),
        0,
        (i) => musicGain(music, i / sampleRate, total),
        track.sampleRate / sampleRate,
      );
    }
  }
  for (const channel of out) for (let i = 0; i < channel.length; i += 1) channel[i] = clamp(channel[i], -1, 1);
  return out;
}

export function musicGain(music: Music, time: number, total: number): number {
  const fadeIn = music.fadeIn > 0 ? clamp(time / music.fadeIn, 0, 1) : 1;
  const fadeOut = music.fadeOut > 0 ? clamp((total - time) / music.fadeOut, 0, 1) : 1;
  return music.volume * fadeIn * fadeOut;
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
