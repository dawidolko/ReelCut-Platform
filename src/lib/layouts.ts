/* Vertical layouts from one wide recording: two people above each other, and a screen with the face under it. */
import { addTrack } from './timeline.ts';
import { clipBox } from './motion.ts';
import { frameSize, newId, type Clip, type Project } from './project.ts';

export type LayoutId = 'fill' | 'two' | 'screen';
type Part = { crop: Clip['crop']; x: number; y: number };
const WHOLE = { l: 0, t: 0, r: 0, b: 0 };

/** Crop that shows a stretch of `ratio` (width by height) centred on a point of the source, as large as allowed. */
export function cropAround(media: { width: number; height: number }, ratio: number, x: number, y: number, size = 1): Clip['crop'] {
  const whole = media.width / Math.max(1, media.height);
  let [w, h] = whole > ratio ? [ratio / whole, 1] : [1, whole / ratio];
  [w, h] = [w * size, h * size];
  const l = Math.min(1 - w, Math.max(0, x - w / 2));
  const t = Math.min(1 - h, Math.max(0, y - h / 2));
  return { l, t, r: 1 - w - l, b: 1 - h - t };
}

/** The whole screen on top, and under it the corner with the face, as wide as the frame. */
function screenParts(media: { width: number; height: number }, ratio: number, spots: { a: number; b: number }): [Part, Part] {
  const top = Math.min(0.6, ratio / (media.width / media.height));
  const crop = cropAround(media, ratio / (1 - top), spots.a, spots.b, 0.42);
  return [{ crop: WHOLE, x: 0.5, y: top / 2 }, { crop, x: 0.5, y: top + (1 - top) / 2 }];
}

/** Applies a layout to clips of the picture. The second view is a copy on an overlay track, without sound. */
export function applyLayout(project: Project, ids: string[], layout: LayoutId, frame: { width: number; height: number }, spots: { a: number; b: number }): Project {
  const plain = clearLayout(project, ids);
  const clips = plain.clips.filter((c) => ids.includes(c.id) && (c.kind === 'video' || c.kind === 'image'));
  if (layout === 'fill' || !clips.length) return plain;
  const ratio = frame.width / frame.height;
  const meets = (c: Clip) => clips.some((o) => c.start < o.start + o.length && c.start + c.length > o.start);
  const free = plain.tracks.find((t) => t.kind === 'overlay' && !t.locked && !plain.clips.some((c) => c.trackId === t.id && meets(c)));
  const made = free ? { project: plain, id: free.id } : addTrack(plain, 'overlay');
  let { project: next } = made;
  for (const clip of clips) {
    const media = next.media.find((m) => m.id === clip.mediaId);
    if (!media) continue;
    const base = { fit: 'contain' as const, scale: 1, rotation: 0, keys: {} };
    const [one, two]: [Part, Part] = layout === 'two'
      ? [{ crop: cropAround(media, ratio * 2, spots.a, 0.45), x: 0.5, y: 0.25 }, { crop: cropAround(media, ratio * 2, spots.b, 0.45), x: 0.5, y: 0.75 }]
      : screenParts(media, ratio, spots);
    const copy: Clip = { ...clip, ...base, ...two, id: newId(), trackId: made.id, layout: clip.id, volume: 0 };
    next = { ...next, clips: [...next.clips.map((c) => (c.id === clip.id ? { ...c, ...base, ...one, layout: 'main' } : c)), copy] };
  }
  return next;
}

/** Back to one picture that fills the frame. */
export function clearLayout(project: Project, ids: string[]): Project {
  return {
    ...project,
    clips: project.clips
      .filter((c) => !(c.layout && c.layout !== 'main' && ids.includes(c.layout)))
      .map((c) => (ids.includes(c.id) && c.layout === 'main' ? { ...c, layout: null, fit: 'cover', x: 0.5, y: 0.5, scale: 1, crop: WHOLE, keys: {} } : c)),
  };
}

/** Turns the frame upright. Text moves to the middle, since a wide film keeps it at the side, and a figure that stood on the lower edge stands on it again. */
export function standUp(project: Project): Project {
  const next: Project = { ...project, format: { ...project.format, aspect: 'vertical' } };
  const [was, now] = [frameSize(project), frameSize(next)];
  if (was.width <= now.width) return next;
  const clips = project.clips.map((c) => {
    if (c.kind === 'text') return c.keys.x ? c : { ...c, x: 0.5 };
    const media = project.media.find((m) => m.id === c.mediaId);
    if (!media?.width || c.fit !== 'contain' || c.keys.y) return c;
    const [old, box] = [clipBox(c, 0, was, media), clipBox(c, 0, now, media)];
    return Math.abs(old.y + old.height / 2 - was.height) > was.height * 0.02 ? c : { ...c, y: 1 - box.height / 2 / now.height };
  });
  return { ...next, clips };
}
