/*
 * The third sample project: a presenter filmed in front of a real green cloth, taken off it and put on a plain ground.
 * The ground is our own and never a real place, because she was not there. Sources and licences are in src/content/credits.ts.
 */
import { DEFAULT_TEXT, emptyProject, newClip, type Locale, type Project } from '@/lib/project';
import { sampleMedia } from '@/editor/engine/sample';

export const GREEN_OPENS_AT = 1.4;
const LENGTH = 4.4;

export function greenProject(locale: Locale, aspect: Project['format']['aspect'] = 'wide'): Project {
  const pl = locale === 'pl';
  const tall = aspect === 'vertical';
  const project = emptyProject(pl ? 'Zielone tło' : 'Green screen');
  const part = { start: 0, length: LENGTH };
  project.clips = [
    newClip('video', 'image', { ...part, id: 'sample-ground-0', mediaId: 'sample-ground' }),
    newClip('overlay', 'video', { ...part, id: 'sample-presenter-0', mediaId: 'sample-presenter', from: 0.6, volume: 0, fit: 'contain', ...(tall ? { scale: 1.1, x: 0.4, y: 0.684 } : { scale: 1, x: 0.24, y: 0.5 }), chroma: { color: '#2fdc52', range: 0.54, soft: 0.14, spill: 1 } }),
    newClip('text', 'text', { id: 'sample-text-0.2', start: 0.2, length: LENGTH - 0.2, x: tall ? 0.5 : 0.67, y: tall ? 0.24 : 0.31, text: { ...DEFAULT_TEXT, style: 'box', accent: '#f7c331', size: 0.15, wide: tall ? 0.86 : 0.54, motionIn: 'rise', text: pl ? 'Dowolne tło' : 'Any background' } }),
    newClip('music', 'audio', { ...part, id: 'sample-music-0', mediaId: 'sample-music', volume: 0.55, fadeOut: 1 }),
  ];
  project.media = ['presenter', 'ground', 'music'].map((id) => sampleMedia(id, locale));
  project.format = { ...project.format, aspect, resolution: 1080 };
  return project;
}
