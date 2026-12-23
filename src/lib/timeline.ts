/* Edits on the timeline as pure functions: place, move, trim, split, ripple, snap. */
import { clamp, newId, newTrack, type Clip, type Media, type Project, type Track } from './project.ts';
import { sourceAt, sourceSpan, speedAt } from './motion.ts';

export const MIN_LENGTH = 0.1;
const EPS = 1e-4;

export const endOf = (clip: Clip) => clip.start + clip.length;
export const totalLength = (project: Project) => project.clips.reduce((max, clip) => Math.max(max, endOf(clip)), 0);
export const onTrack = (project: Project, trackId: string) => project.clips.filter((c) => c.trackId === trackId).sort((a, b) => a.start - b.start);
export const isLocked = (project: Project, clip: Clip) => Boolean(project.tracks.find((t) => t.id === clip.trackId)?.locked);
export const clipAt = (project: Project, trackId: string, time: number) =>
  project.clips.find((c) => c.trackId === trackId && time >= c.start - EPS && time < endOf(c) - EPS);

/** Which kinds of clip a track accepts. */
export function accepts(track: Track, clip: Pick<Clip, 'kind'>): boolean {
  if (track.kind === 'text') return clip.kind === 'text' || clip.kind === 'sticker';
  if (track.kind === 'music' || track.kind === 'voice') return clip.kind === 'audio';
  if (track.kind === 'overlay') return clip.kind !== 'audio';
  return clip.kind === 'video' || clip.kind === 'image';
}

export function mapClips(project: Project, ids: Iterable<string>, change: (clip: Clip) => Clip): Project {
  const set = new Set(ids);
  return { ...project, clips: project.clips.map((clip) => (set.has(clip.id) && !isLocked(project, clip) ? change(clip) : clip)) };
}

/** The start nearest to `start` where a clip of this length fits between the others. */
export function freeStart(others: Clip[], start: number, length: number): number {
  const sorted = [...others].sort((a, b) => a.start - b.start);
  let best = Infinity;
  let from = 0;
  for (const next of [...sorted, null]) {
    const to = next ? next.start : Infinity;
    if (to - from >= length - EPS) {
      const place = clamp(start, from, Math.max(from, to - length));
      if (Math.abs(place - start) < Math.abs(best - start)) best = place;
    }
    if (next) from = Math.max(from, endOf(next));
  }
  return best;
}

/** Moves clips together by time and by track; they never overlap others on the target track. */
export function moveClips(project: Project, ids: string[], dt: number, target?: string): Project {
  const moving = project.clips.filter((c) => ids.includes(c.id) && !isLocked(project, c));
  if (!moving.length) return project;
  const shift = Math.max(dt, -Math.min(...moving.map((c) => c.start)));
  const rest = project.clips.filter((c) => !moving.includes(c));
  const track = moving.length === 1 && target ? project.tracks.find((t) => t.id === target) : undefined;
  if (moving.length === 1) {
    const clip = moving[0];
    const trackId = track && !track.locked && accepts(track, clip) ? track.id : clip.trackId;
    const start = freeStart(rest.filter((c) => c.trackId === trackId), clip.start + shift, clip.length);
    return { ...project, clips: project.clips.map((c) => (c === clip ? { ...c, trackId, start } : c)) };
  }
  const moved = moving.map((c) => ({ ...c, start: c.start + shift }));
  const clash = moved.some((c) => rest.some((o) => o.trackId === c.trackId && c.start < endOf(o) - EPS && endOf(c) > o.start + EPS));
  return clash ? project : { ...project, clips: project.clips.map((c) => moved.find((m) => m.id === c.id) ?? c) };
}

/** Swaps the order of a clip with its neighbour, closing up: what the arrow buttons on a phone do. */
export function stepClip(project: Project, id: string, by: -1 | 1): Project {
  const clip = project.clips.find((c) => c.id === id);
  if (!clip || isLocked(project, clip)) return project;
  const row = onTrack(project, clip.trackId);
  const index = row.indexOf(clip);
  const other = row[index + by];
  if (!other) return project;
  const [first, second] = by < 0 ? [clip, other] : [other, clip];
  const start = Math.min(clip.start, other.start);
  return {
    ...project,
    clips: project.clips.map((c) => (c === first ? { ...c, start } : c === second ? { ...c, start: start + first.length } : c)),
  };
}

const shiftKeys = (clip: Clip, by: number): Clip['keys'] =>
  Object.fromEntries(Object.entries(clip.keys).map(([prop, keys]) => [prop, keys.map((key) => ({ ...key, t: key.t - by }))]));

/** The clip from `at` seconds on. Works backwards too, when `at` is negative. */
function tail(clip: Clip, at: number): Clip {
  return {
    ...clip, start: clip.start + at, length: clip.length - at, from: Math.max(0, sourceAt(clip, at)),
    speed: speedAt(clip, at), keys: shiftKeys(clip, at), ...cueSpan(clip, at, clip.length),
  };
}

/** The words of a caption between two of its moments, with the text to match. */
function cueSpan(clip: Clip, from: number, to: number): Partial<Clip> {
  if (!clip.cues || !clip.text) return {};
  const inside = clip.cues.filter((cue) => cue.t + cue.d / 2 >= from && cue.t + cue.d / 2 < to);
  if (!inside.length || (inside.length === clip.cues.length && from === 0)) return {};
  return { cues: inside.map((cue) => ({ ...cue, t: Math.max(0, cue.t - from) })), text: { ...clip.text, text: inside.map((c) => c.text).join(' ') } };
}

/** A title or caption when time is taken out from under it: it gets shorter and loses the words that fell away. */
function shortenText(clip: Clip, from: number, to: number): Clip[] {
  const [a, b] = [Math.max(0, from - clip.start), Math.min(clip.length, to - clip.start)];
  const length = clip.length - (b - a);
  if (length < MIN_LENGTH) return [];
  const start = Math.min(clip.start, Math.max(from, clip.start - (to - from)));
  const base = { ...clip, start: clip.start < from ? clip.start : start, length, keys: Object.fromEntries(Object.entries(clip.keys).map(([prop, keys]) => [prop, keys.filter((k) => k.t <= a || k.t >= b).map((k) => (k.t >= b ? { ...k, t: k.t - (b - a) } : k))])) };
  if (!clip.cues || !clip.text) return [base];
  const cues = clip.cues.flatMap((cue) => {
    const middle = cue.t + cue.d / 2;
    if (middle > a && middle < b) return [];
    const t = middle >= b ? Math.max(a, cue.t - (b - a)) : cue.t;
    return [{ ...cue, t, d: Math.min(cue.d, length - t) }];
  });
  return cues.length ? [{ ...base, cues, text: { ...clip.text, text: cues.length === clip.cues.length ? clip.text.text : cues.map((c) => c.text).join(' ') } }] : [];
}

export function split(project: Project, time: number, ids?: string[]): Project {
  const clips = project.clips.flatMap((clip) => {
    const at = time - clip.start;
    const wanted = !ids?.length || ids.includes(clip.id);
    if (!wanted || isLocked(project, clip) || at < MIN_LENGTH || clip.length - at < MIN_LENGTH) return [clip];
    const left = { ...clip, ...cueSpan(clip, 0, at), length: at, speedEnd: speedAt(clip, at), fadeOut: 0 };
    const right = { ...tail(clip, at), id: newId(), fadeIn: 0, transition: { ...clip.transition, kind: 'cut' as const } };
    return [left, right];
  });
  return clips.length === project.clips.length ? project : { ...project, clips };
}

/** Moves one edge of a clip to a time. Stops at its neighbours and at the ends of the source. */
export function trim(project: Project, id: string, edge: 'start' | 'end', time: number): Project {
  const clip = project.clips.find((c) => c.id === id);
  if (!clip || isLocked(project, clip)) return project;
  const row = onTrack(project, clip.trackId);
  const index = row.indexOf(clip);
  const media = project.media.find((m) => m.id === clip.mediaId);
  const timed = media && media.kind !== 'image';
  const change = (next: Clip) => ({ ...project, clips: project.clips.map((c) => (c === clip ? next : c)) });
  if (edge === 'start') {
    const before = row[index - 1];
    const least = Math.max(before ? endOf(before) : 0, timed ? clip.start - clip.from / clip.speed : 0);
    return change(tail(clip, clamp(time, least, endOf(clip) - MIN_LENGTH) - clip.start));
  }
  const after = row[index + 1];
  const room = timed ? clip.length + (media.duration - clip.from - sourceSpan(clip)) / clip.speedEnd : Infinity;
  const most = Math.min(after ? after.start - clip.start : Infinity, room);
  const length = clamp(time - clip.start, MIN_LENGTH, Math.max(MIN_LENGTH, most));
  return change({ ...clip, length, speedEnd: length < clip.length ? speedAt(clip, length) : clip.speedEnd });
}

/** Changes speed, keeps the same footage and pushes the rest of the track along. */
export function setSpeed(project: Project, id: string, speed: number, speedEnd: number): Project {
  const clip = project.clips.find((c) => c.id === id);
  if (!clip || isLocked(project, clip)) return project;
  const length = Math.max(MIN_LENGTH, sourceSpan(clip) / ((speed + speedEnd) / 2));
  const by = length - clip.length;
  return {
    ...project,
    clips: project.clips.map((c) => {
      if (c === clip) return { ...c, speed, speedEnd, length };
      return c.trackId === clip.trackId && c.start >= endOf(clip) - EPS ? { ...c, start: c.start + by } : c;
    }),
  };
}

export function removeClips(project: Project, ids: string[]): Project {
  return { ...project, clips: project.clips.filter((c) => !ids.includes(c.id) || isLocked(project, c)) };
}

/** Deletes clips and closes the gaps they leave on their own tracks. */
export function rippleDelete(project: Project, ids: string[]): Project {
  const gone = project.clips.filter((c) => ids.includes(c.id) && !isLocked(project, c));
  const left = project.clips.filter((c) => !gone.includes(c));
  return {
    ...project,
    clips: left.map((clip) => {
      const by = gone.filter((g) => g.trackId === clip.trackId && g.start < clip.start).reduce((sum, g) => sum + g.length, 0);
      return by ? { ...clip, start: clip.start - by } : clip;
    }),
  };
}

export function closeGaps(project: Project, trackId: string): Project {
  let at = 0;
  const starts = new Map(onTrack(project, trackId).map((clip) => [clip.id, (at += clip.length) - clip.length]));
  return { ...project, clips: project.clips.map((c) => (starts.has(c.id) ? { ...c, start: starts.get(c.id)! } : c)) };
}

/** Takes a stretch of time out of the given tracks and pulls everything after it back. */
export function removeTime(project: Project, from: number, to: number, trackIds: string[]): Project {
  const inside = (clip: Clip) => trackIds.includes(clip.trackId) && !isLocked(project, clip);
  const gap = to - from;
  const clips = project.clips.flatMap((clip): Clip[] => {
    if (!inside(clip) || endOf(clip) <= from + EPS) return [clip];
    if (clip.start >= to - EPS) return [{ ...clip, start: clip.start - gap }];
    if (clip.kind === 'text' || clip.kind === 'sticker') return shortenText(clip, from, to);
    const parts: Clip[] = [];
    const before = from - clip.start;
    if (before >= MIN_LENGTH) parts.push({ ...clip, length: before, speedEnd: speedAt(clip, before) });
    const after = to - clip.start;
    if (clip.length - after >= MIN_LENGTH) {
      parts.push({ ...tail(clip, after), id: parts.length ? newId() : clip.id, start: from, transition: parts.length ? { ...clip.transition, kind: 'cut' } : clip.transition });
    }
    return parts;
  });
  const markers = project.markers.flatMap((m) => (m.t <= from ? [m] : m.t < to ? [] : [{ ...m, t: m.t - gap }]));
  return { ...project, clips, markers };
}

/** Copies of clips, starting at `time`, on their own tracks or on new ones when there is no room. */
export function paste(project: Project, copied: Clip[], time: number): { project: Project; ids: string[] } {
  const base = Math.min(...copied.map((c) => c.start));
  let next = project;
  const ids: string[] = [];
  for (const clip of copied) {
    const start = time + clip.start - base;
    const home = next.tracks.find((t) => t.id === clip.trackId) ?? next.tracks.find((t) => accepts(t, clip));
    const free = home && !home.locked && !next.clips.some((c) => c.trackId === home.id && start < endOf(c) - EPS && start + clip.length > c.start + EPS);
    let trackId = home?.id;
    if (!free) {
      const spare = next.tracks.find((t) => t.kind === home?.kind && t.id !== home?.id && !t.locked && !next.clips.some((c) => c.trackId === t.id && start < endOf(c) - EPS && start + clip.length > c.start + EPS));
      if (spare) trackId = spare.id;
      else {
        const kind = clip.kind === 'audio' ? (home?.kind ?? 'music') : clip.kind === 'text' || clip.kind === 'sticker' ? 'text' : 'overlay';
        const made = addTrack(next, kind);
        next = made.project;
        trackId = made.id;
      }
    }
    const id = newId();
    ids.push(id);
    next = { ...next, clips: [...next.clips, { ...clip, id, trackId: trackId!, start }] };
  }
  return { project: next, ids };
}

/** A new track above the last one of its kind. */
export function addTrack(project: Project, kind: Track['kind']): { project: Project; id: string } {
  const track = newTrack(kind);
  const last = project.tracks.findLastIndex((t) => t.kind === kind);
  const tracks = [...project.tracks];
  tracks.splice(last < 0 ? tracks.length : last + 1, 0, track);
  return { project: { ...project, tracks }, id: track.id };
}

/** Puts a clip on the first track of a kind that has room at that time, adding a track when none has. */
export function addClip(project: Project, clip: Clip, kind: Track['kind'], append = false): Project {
  const tracks = project.tracks.filter((t) => t.kind === kind && !t.locked);
  if (append && tracks.length) {
    const start = onTrack(project, tracks[0].id).reduce((max, c) => Math.max(max, endOf(c)), 0);
    return { ...project, clips: [...project.clips, { ...clip, trackId: tracks[0].id, start }] };
  }
  const free = tracks.find((t) => !project.clips.some((c) => c.trackId === t.id && clip.start < endOf(c) - EPS && endOf(clip) > c.start + EPS));
  const made = free ? { project, id: free.id } : addTrack(project, kind);
  return { ...made.project, clips: [...made.project.clips, { ...clip, trackId: made.id }] };
}

export function snapPoints(project: Project, without: string[], extra: number[] = []): number[] {
  const points = project.clips.filter((c) => !without.includes(c.id)).flatMap((c) => [c.start, endOf(c)]);
  return [0, ...points, ...project.markers.map((m) => m.t), ...extra];
}

/** The shift that brings one of `edges` onto the nearest point within reach, and the point itself. */
export function snap(edges: number[], points: number[], reach: number): { by: number; at: number | null } {
  let best = { by: 0, at: null as number | null };
  let distance = reach;
  for (const edge of edges) {
    for (const point of points) {
      if (Math.abs(point - edge) < distance) {
        distance = Math.abs(point - edge);
        best = { by: point - edge, at: point };
      }
    }
  }
  return best;
}

/** Tracks that can be heard or seen, with solo taken into account separately for sound and picture. */
export function audible(project: Project, track: Track): boolean {
  const solo = project.tracks.some((t) => t.solo);
  return !track.muted && (!solo || track.solo);
}

export function usedMedia(project: Project): Media[] {
  return project.media.filter((m) => project.clips.some((c) => c.mediaId === m.id));
}
