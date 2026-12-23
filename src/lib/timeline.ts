/* Timeline maths: where each piece sits in the finished video, what is on screen at a moment, and the edits. */
import { clamp, newId, type Piece, type TransitionId } from './project.ts';

export const TRANSITION_SECONDS = 0.5;
export const MIN_PIECE = 0.1;

export type Segment = {
  piece: Piece;
  start: number;
  end: number;
  /** Seconds this segment shares with the previous one (crossfade and slide). */
  overlap: number;
  transition: TransitionId;
  /** Length of the transition into this segment, 0 for a hard cut. */
  blend: number;
};

export function pieceLength(piece: Piece): number {
  return Math.max(0, piece.to - piece.from) / (piece.speed > 0 ? piece.speed : 1);
}

export function layout(pieces: Piece[]): Segment[] {
  const kept = pieces.filter((piece) => piece.enabled && piece.to > piece.from);
  const segments: Segment[] = [];
  let cursor = 0;
  kept.forEach((piece, index) => {
    const transition = index === 0 ? 'cut' : piece.transition;
    const length = pieceLength(piece);
    const blend =
      transition === 'cut' ? 0 : Math.min(TRANSITION_SECONDS, length / 2, pieceLength(kept[index - 1] ?? piece) / 2);
    const overlap = transition === 'crossfade' || transition === 'slide' ? blend : 0;
    const start = cursor - overlap;
    segments.push({ piece, start, end: start + length, overlap, transition, blend });
    cursor = start + length;
  });
  return segments;
}

export function totalLength(segments: Segment[]): number {
  return segments.length ? segments[segments.length - 1].end : 0;
}

export type Layer = { segment: Segment; sourceTime: number; alpha: number; offset: number };

export function sourceTimeOf(segment: Segment, time: number): number {
  const { piece } = segment;
  return clamp(piece.from + (time - segment.start) * piece.speed, piece.from, Math.max(piece.from, piece.to - 0.001));
}

/** The layers to draw at `time`, bottom first, plus how dark the frame is (dip to black). */
export function frameAt(segments: Segment[], time: number): { layers: Layer[]; dark: number } {
  if (!segments.length) return { layers: [], dark: 0 };
  const t = clamp(time, 0, totalLength(segments));
  let index = segments.length - 1;
  while (index > 0 && t < segments[index].start) index -= 1;
  const segment = segments[index];
  const into = t - segment.start;
  const layers: Layer[] = [];
  let dark = 0;

  if (segment.overlap > 0 && into < segment.overlap) {
    const progress = into / segment.overlap;
    const before = segments[index - 1];
    const slide = segment.transition === 'slide';
    layers.push({ segment: before, sourceTime: sourceTimeOf(before, t), alpha: 1, offset: slide ? -progress : 0 });
    layers.push({ segment, sourceTime: sourceTimeOf(segment, t), alpha: slide ? 1 : progress, offset: slide ? 1 - progress : 0 });
  } else {
    layers.push({ segment, sourceTime: sourceTimeOf(segment, t), alpha: 1, offset: 0 });
  }

  if (segment.transition === 'dip' && into < segment.blend / 2) dark = 1 - into / (segment.blend / 2);
  const next = segments[index + 1];
  if (next?.transition === 'dip' && next.start - t < next.blend / 2) dark = 1 - (next.start - t) / (next.blend / 2);

  return { layers, dark };
}

/** Finished-timeline time of a source moment, or null when that moment was cut away. */
export function fromSource(segments: Segment[], mediaId: string, sourceTime: number): number | null {
  for (const segment of segments) {
    const { piece } = segment;
    if (piece.mediaId === mediaId && sourceTime >= piece.from && sourceTime <= piece.to) {
      return segment.start + (sourceTime - piece.from) / piece.speed;
    }
  }
  return null;
}

/** Splits whatever is under `time`; a point too close to an edge is ignored. */
export function splitAt(pieces: Piece[], time: number): Piece[] {
  const { layers } = frameAt(layout(pieces), time);
  const top = layers[layers.length - 1];
  if (!top) return pieces;
  const { piece } = top.segment;
  const at = top.sourceTime;
  if (at <= piece.from + MIN_PIECE || at >= piece.to - MIN_PIECE) return pieces;
  return pieces.flatMap((entry) =>
    entry.id === piece.id
      ? [
          { ...entry, to: at },
          { ...entry, id: newId(), from: at, transition: 'cut' as const },
        ]
      : [entry],
  );
}

export function trimPiece(pieces: Piece[], id: string, edge: 'from' | 'to', sourceTime: number, limit: number): Piece[] {
  return pieces.map((piece) => {
    if (piece.id !== id) return piece;
    return edge === 'from'
      ? { ...piece, from: clamp(sourceTime, 0, piece.to - MIN_PIECE) }
      : { ...piece, to: clamp(sourceTime, piece.from + MIN_PIECE, limit) };
  });
}

export function movePiece(pieces: Piece[], from: number, to: number): Piece[] {
  if (from === to || from < 0 || from >= pieces.length || to < 0 || to >= pieces.length) return pieces;
  const copy = [...pieces];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}

/** The nearest point within `tolerance`, otherwise the value itself. */
export function snap(value: number, points: number[], tolerance: number): number {
  let best = value;
  let distance = tolerance;
  for (const point of points) {
    const gap = Math.abs(point - value);
    if (gap <= distance) {
      best = point;
      distance = gap;
    }
  }
  return best;
}

/** Moves each join to the closest beat within half a second by stretching or shortening the earlier piece. */
export function snapCutsToBeats(pieces: Piece[], beats: number[], limit: (piece: Piece) => number): Piece[] {
  let result = pieces;
  const joins = layout(pieces).length - 1;
  for (let i = 0; i < joins; i += 1) {
    const segment = layout(result)[i];
    const beat = snap(segment.end, beats, 0.5);
    if (Math.abs(beat - segment.end) < 0.001) continue;
    const { piece } = segment;
    result = trimPiece(result, piece.id, 'to', piece.to + (beat - segment.end) * piece.speed, limit(piece));
  }
  return result;
}
