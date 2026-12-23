/* Finding the quiet parts of a recording and cutting them out of the timeline. */
import type { Clip, Project } from './project.ts';
import { sourceAt } from './motion.ts';
import { endOf, MIN_LENGTH, removeTime } from './timeline.ts';

export const WINDOW = 0.02;

export type Range = { from: number; to: number };
export type SilenceSettings = { threshold: number; minSilence: number; padding: number };
export const DEFAULT_SILENCE: SilenceSettings = { threshold: -38, minSilence: 0.45, padding: 0.12 };

/** RMS loudness per window, 0..1. */
export function envelope(samples: Float32Array, sampleRate: number): Float32Array {
  const step = Math.max(1, Math.round(sampleRate * WINDOW));
  const out = new Float32Array(Math.ceil(samples.length / step));
  for (let i = 0; i < out.length; i += 1) {
    const end = Math.min(samples.length, (i + 1) * step);
    let sum = 0;
    for (let j = i * step; j < end; j += 1) sum += samples[j] * samples[j];
    out[i] = Math.sqrt(sum / Math.max(1, end - i * step));
  }
  return out;
}

/**
 * Stretches quieter than `threshold` (dBFS) for at least `minSilence` seconds. `padding` keeps a breath
 * of sound on each side of speech, so words are not clipped.
 */
export function detectSilence(levels: Float32Array, settings: SilenceSettings, step = WINDOW): Range[] {
  const limit = 10 ** (settings.threshold / 20);
  const ranges: Range[] = [];
  let start = -1;
  for (let i = 0; i <= levels.length; i += 1) {
    const quiet = i < levels.length && levels[i] < limit;
    if (quiet && start < 0) start = i;
    if (!quiet && start >= 0) {
      const from = start * step;
      const to = i * step;
      if (to - from >= settings.minSilence) {
        // Nothing to protect at the very start or end of the file.
        const range = { from: start === 0 ? from : from + settings.padding, to: i >= levels.length ? to : to - settings.padding };
        if (range.to - range.from > MIN_LENGTH) ranges.push(range);
      }
      start = -1;
    }
  }
  return ranges;
}

/** The quiet stretches of one clip, in timeline seconds. */
export function silenceIn(clip: Clip, levels: Float32Array, settings: SilenceSettings): Range[] {
  const first = Math.floor(clip.from / WINDOW);
  const count = Math.max(0, Math.floor(clip.length / WINDOW));
  // Loudness is read through the clip's own speed, so ranges are already on the timeline's clock.
  const seen = Float32Array.from({ length: count }, (_, i) => levels[Math.min(levels.length - 1, Math.max(first, Math.floor(sourceAt(clip, i * WINDOW) / WINDOW)))] ?? 0);
  return detectSilence(seen, settings).map((range) => ({ from: clip.start + range.from, to: clip.start + range.to }));
}

/** Cuts ranges out of the timeline, last one first so earlier times stay true. Music plays on. */
export function cutSilence(project: Project, ranges: Range[]): Project {
  const tracks = project.tracks.filter((t) => t.kind !== 'music' && !t.locked).map((t) => t.id);
  const isMusic = (clip: Clip) => project.tracks.some((t) => t.id === clip.trackId && t.kind === 'music');
  const lastOf = (clips: Clip[]) => clips.filter((c) => !isMusic(c)).reduce((max, c) => Math.max(max, endOf(c)), 0);
  const next = [...ranges].sort((a, b) => b.from - a.from).reduce((now, range) => removeTime(now, range.from, range.to, tracks), project);
  // Music that stopped with the picture still does.
  const [before, after] = [lastOf(project.clips), lastOf(next.clips)];
  return { ...next, clips: next.clips.map((c) => (isMusic(c) && endOf(c) <= before + 1 && endOf(c) > after && after - c.start > 1 ? { ...c, length: after - c.start } : c)) };
}
