/* A project as one file: a short header, the project as JSON and then every source file, byte for byte. */
import { ASPECTS, newClip, newId, type Clip, type Media, type Project, type Track } from './project.ts';

const MAGIC = 'REELCUT3';
type Entry = { id: string; type: string; size: number };

export function packProject(project: Project, files: Map<string, Blob>): Blob {
  const entries: Entry[] = [...files].map(([id, blob]) => ({ id, type: blob.type, size: blob.size }));
  const head = new TextEncoder().encode(JSON.stringify({ project, entries }));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, head.length, true);
  return new Blob([MAGIC, size, head, ...files.values()], { type: 'application/x-reelcut' });
}

const text = (value: unknown): value is string => typeof value === 'string' && value.length < 5000;
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const all = <T>(value: unknown, good: (item: T) => boolean): value is T[] => Array.isArray(value) && value.every((item) => item !== null && typeof item === 'object' && good(item as T));

function sound(project: Project | undefined): project is Project {
  return Boolean(
    project && project.version === 3 && text(project.name) && number(project.master) && number(project.duck) &&
      project.format && project.format.aspect in ASPECTS && number(project.format.resolution) && number(project.format.fps) && /^#[0-9a-f]{6}$/i.test(project.format.background) &&
      all<Media>(project.media, (m) => text(m.id) && text(m.name) && number(m.duration) && number(m.width) && number(m.height)) &&
      all<Track>(project.tracks, (t) => text(t.id) && ['video', 'overlay', 'text', 'music', 'voice'].includes(t.kind)) &&
      all<Clip>(project.clips, (c) => text(c.id) && text(c.trackId) && [c.start, c.length, c.from, c.speed, c.speedEnd, c.x, c.y, c.scale].every(number) && c.start >= 0 && c.length > 0 && c.speed > 0 && c.speedEnd > 0) &&
      all<{ t: number }>(project.markers, (m) => number(m.t)),
  );
}

/** Opens a project file. Everything in it gets a new id, so it can never overwrite what is already stored. */
export async function unpackProject(file: Blob): Promise<{ project: Project; files: Map<string, Blob> }> {
  const start = await file.slice(0, 12).arrayBuffer();
  if (start.byteLength < 12 || new TextDecoder().decode(start.slice(0, 8)) !== MAGIC) throw new Error('not-a-project');
  const length = new DataView(start).getUint32(8, true);
  const { project, entries } = JSON.parse(await file.slice(12, 12 + length).text()) as { project?: Project; entries?: Entry[] };
  if (!sound(project) || !all<Entry>(entries, (e) => text(e.id) && text(e.type) && Number.isSafeInteger(e.size) && e.size >= 0)) throw new Error('not-a-project');
  const ids = new Map(project.media.map((m) => [m.id, m.sample ? m.id : newId()]));
  const files = new Map<string, Blob>();
  let at = 12 + length;
  for (const entry of entries) {
    if (at + entry.size > file.size) throw new Error('cut-short');
    const id = ids.get(entry.id);
    if (id) files.set(id, file.slice(at, at + entry.size, entry.type));
    at += entry.size;
  }
  const clips = project.clips.map((clip) => ({ ...newClip(clip.trackId, clip.kind), ...clip, id: newId(), mediaId: clip.mediaId ? (ids.get(clip.mediaId) ?? null) : null }));
  return { project: { ...project, id: newId(), media: project.media.map((m) => ({ ...m, id: ids.get(m.id)! })), clips }, files };
}
