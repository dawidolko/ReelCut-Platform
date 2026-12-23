/* Finding the quiet parts of a recording and cutting them out of the timeline. */
import { newId, type Piece } from './project.ts';
import { MIN_PIECE } from './timeline.ts';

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
        if (range.to - range.from > MIN_PIECE) ranges.push(range);
      }
      start = -1;
    }
  }
  return ranges;
}

/** Removes the source ranges of one file from every piece cut from it. */
export function cutRanges(pieces: Piece[], mediaId: string, ranges: Range[]): Piece[] {
  if (!ranges.length) return pieces;
  return pieces.flatMap((piece) => {
    if (piece.mediaId !== mediaId || !piece.enabled) return [piece];
    let parts: Range[] = [{ from: piece.from, to: piece.to }];
    for (const range of ranges) {
      parts = parts.flatMap((part) => {
        if (range.to <= part.from || range.from >= part.to) return [part];
        const out: Range[] = [];
        if (range.from - part.from >= MIN_PIECE) out.push({ from: part.from, to: range.from });
        if (part.to - range.to >= MIN_PIECE) out.push({ from: range.to, to: part.to });
        return out;
      });
    }
    if (parts.length === 1 && parts[0].from === piece.from && parts[0].to === piece.to) return [piece];
    return parts.map((part, index) => ({
      ...piece,
      ...part,
      id: index === 0 ? piece.id : newId(),
      transition: index === 0 ? piece.transition : ('cut' as const),
    }));
  });
}
