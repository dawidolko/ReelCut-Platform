'use client';

/* The session: project with undo, the loaded files, autosave and restore. */
import { useCallback, useEffect, useRef, useState } from 'react';
import * as history from '@/lib/history';
import { emptyProject, newPiece, type Project } from '@/lib/project';
import { loadAsset, release, type Assets } from './engine/assets';
import { clearAll, readFile, readProject, saveFile, saveProject } from './engine/store';

export function useProject() {
  const [state, setState] = useState(() => history.start<Project>(emptyProject()));
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Bumped when a file finishes loading, since the asset map itself is mutable.
  const [assetVersion, setAssetVersion] = useState(0);
  const assets = useRef<Assets>(new Map());
  const project = state.present;

  const update = useCallback((change: (p: Project) => Project, tag = '') => {
    setState((current) => history.push(current, change(current.present), tag));
  }, []);
  const undo = useCallback(() => setState(history.undo), []);
  const redo = useCallback(() => setState(history.redo), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const saved = await readProject();
        if (saved?.version === 2) {
          const lost = new Set<string>();
          for (const media of saved.media) {
            const blob = await readFile(media.id);
            if (!blob) {
              lost.add(media.id);
              continue;
            }
            try {
              assets.current.set(media.id, (await loadAsset(blob, media.name, media.id)).asset);
            } catch {
              lost.add(media.id);
            }
          }
          if (alive) {
            setState(
              history.start({
                ...saved,
                media: saved.media.filter((m) => !lost.has(m.id)),
                pieces: saved.pieces.filter((p) => !lost.has(p.mediaId)),
                music: saved.music && !lost.has(saved.music.mediaId) ? saved.music : null,
              }),
            );
            setAssetVersion((v) => v + 1);
          }
        }
      } catch {
        if (alive) setSaveFailed(true);
      }
      if (alive) setReady(true);
    })();
    const map = assets.current;
    return () => {
      alive = false;
      release(map);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const save = () => saveProject(project).then(() => setSaveFailed(false), () => setSaveFailed(true));
    const timer = setTimeout(save, 400);
    window.addEventListener('pagehide', save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', save);
    };
  }, [project, ready]);

  /** Loads files; videos go to the end of the timeline, audio becomes the music track. */
  const addFiles = useCallback(async (files: File[]): Promise<boolean> => {
    let allGood = true;
    for (const file of files) {
      try {
        const { media, asset } = await loadAsset(file, file.name);
        assets.current.set(media.id, asset);
        saveFile(media.id, file).catch(() => setSaveFailed(true));
        setAssetVersion((v) => v + 1);
        update((p) => ({
          ...p,
          media: [...p.media, media],
          pieces: media.kind === 'video' ? [...p.pieces, newPiece(media)] : p.pieces,
          music: media.kind === 'audio' ? { mediaId: media.id, volume: 0.6, fadeIn: 1, fadeOut: 2, offset: 0 } : p.music,
        }));
      } catch {
        allGood = false;
      }
    }
    return allGood;
  }, [update]);

  const reset = useCallback(async () => {
    release(assets.current);
    setState(history.start(emptyProject()));
    await clearAll().catch(() => setSaveFailed(true));
  }, []);

  return {
    project,
    update,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    assets: assets.current,
    assetVersion,
    addFiles,
    reset,
    ready,
    saveFailed,
  };
}

export type Session = ReturnType<typeof useProject>;
