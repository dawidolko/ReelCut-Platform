/* Cuts on the beat: the clips of a row get lengths that end on beats of the music.
   cutToBeats: `beats` are seconds of the timeline. Clips keep their order and their beginning; each ends on
   the beat nearest to its present end that its footage reaches. */
import { sourceSpan } from './motion.ts';
import type { Project } from './project.ts';
import { isLocked, MIN_LENGTH, onTrack } from './timeline.ts';

export function cutToBeats(project: Project, trackId: string, beats: number[]): Project {
  const row = onTrack(project, trackId);
  if (!row.length || row.some((c) => isLocked(project, c)) || beats.length < 2) return project;
  const places = new Map<string, { start: number; length: number }>();
  let at = row[0].start;
  for (const clip of row) {
    const media = project.media.find((m) => m.id === clip.mediaId);
    const timed = media && media.kind !== 'image';
    const most = timed ? clip.length + Math.max(0, (media.duration - clip.from - sourceSpan(clip)) / clip.speedEnd) : Infinity;
    const wanted = at + clip.length;
    const reachable = beats.filter((b) => b >= at + 0.3 && b - at <= most + 0.02);
    const end = reachable.length ? reachable.reduce((best, b) => (Math.abs(b - wanted) < Math.abs(best - wanted) ? b : best)) : at + clip.length;
    places.set(clip.id, { start: at, length: Math.max(MIN_LENGTH, end - at) });
    at = end;
  }
  return { ...project, clips: project.clips.map((c) => (places.has(c.id) ? { ...c, ...places.get(c.id)! } : c)) };
}
