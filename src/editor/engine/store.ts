/* Projects and their files in IndexedDB, all on this device. */
import type { Project } from '@/lib/project';
import { withStore as run } from '@/lib/inbox';
import { openSaved } from '@/lib/migrate';

export type Saved = { id: string; name: string; updated: number; length: number; thumb: string; project: Project };
export const saveFile = (id: string, blob: Blob) => run('files', 'readwrite', (s) => s.put(blob, id));
export const readFile = (id: string) => run<Blob | undefined>('files', 'readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>);
export const saveProject = (saved: Saved) => run('projects', 'readwrite', (s) => s.put(saved, saved.id));

/** Every saved project, newest first. A project from the first version of the editor is brought over once. */
export async function listProjects(): Promise<Saved[]> {
  const old = await run<Parameters<typeof openSaved>[0] | undefined>('project', 'readonly', (s) => s.get('current'));
  if (old) {
    const project = openSaved(old);
    if (project.clips.length) await saveProject({ id: project.id, name: project.name, updated: Date.now(), length: 0, thumb: '', project });
    await run('project', 'readwrite', (s) => s.delete('current'));
  }
  const all = await run<Saved[]>('projects', 'readonly', (s) => s.getAll());
  return all.map((saved) => ({ ...saved, project: openSaved(saved.project) })).sort((a, b) => b.updated - a.updated);
}

/** Deletes a project and the files no other project uses. */
export async function deleteProject(id: string): Promise<void> {
  await run('projects', 'readwrite', (s) => s.delete(id));
  const used = new Set((await listProjects()).flatMap((saved) => (saved.project?.media ?? []).map((m) => m.id)));
  for (const key of await run<IDBValidKey[]>('files', 'readonly', (s) => s.getAllKeys())) {
    // Masks are stored under the id of their file with a suffix.
    if (!used.has(String(key).split('#')[0])) await run('files', 'readwrite', (s) => s.delete(key));
  }
}
