/* A project as one file: a short header, the project as JSON and then every source file, byte for byte. */
import type { Project } from './project.ts';

const MAGIC = 'REELCUT3';
type Entry = { id: string; type: string; size: number };

export function packProject(project: Project, files: Map<string, Blob>): Blob {
  const entries: Entry[] = [...files].map(([id, blob]) => ({ id, type: blob.type, size: blob.size }));
  const head = new TextEncoder().encode(JSON.stringify({ project, entries }));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, head.length, true);
  return new Blob([MAGIC, size, head, ...files.values()], { type: 'application/x-reelcut' });
}

export async function unpackProject(file: Blob): Promise<{ project: Project; files: Map<string, Blob> }> {
  const start = await file.slice(0, 12).arrayBuffer();
  if (new TextDecoder().decode(start.slice(0, 8)) !== MAGIC) throw new Error('not-a-project');
  const length = new DataView(start).getUint32(8, true);
  const { project, entries } = JSON.parse(await file.slice(12, 12 + length).text()) as { project: Project; entries: Entry[] };
  if (project?.version !== 3 || !Array.isArray(project.clips)) throw new Error('not-a-project');
  const files = new Map<string, Blob>();
  let at = 12 + length;
  for (const entry of entries) {
    files.set(entry.id, file.slice(at, at + entry.size, entry.type));
    at += entry.size;
  }
  if (at > file.size) throw new Error('cut-short');
  return { project, files };
}
