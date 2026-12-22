/* Every address on the site, in both languages: the editor and one page per job people search for. */
import type { Locale } from '../lib/project.ts';

export const SITE = 'https://reelcut.dawidolko.pl';

export type ToolId = 'media' | 'cut' | 'silence' | 'crop' | 'captions' | 'music' | 'adjust' | 'export';

export type JobId = 'crop' | 'trim' | 'silence' | 'subtitles' | 'gif' | 'merge' | 'compress' | 'speed';

export const JOB_IDS: JobId[] = ['crop', 'trim', 'silence', 'subtitles', 'gif', 'merge', 'compress', 'speed'];

export const JOB_ROUTES: Record<JobId, { tool: ToolId; slug: Record<Locale, string> }> = {
  crop: { tool: 'crop', slug: { en: 'crop-video-to-9-16', pl: 'przytnij-wideo-do-9-16' } },
  trim: { tool: 'cut', slug: { en: 'trim-video', pl: 'przytnij-film-online' } },
  silence: { tool: 'silence', slug: { en: 'remove-silence-from-video', pl: 'usun-cisze-z-filmu' } },
  subtitles: { tool: 'captions', slug: { en: 'add-subtitles-to-video', pl: 'dodaj-napisy-do-filmu' } },
  gif: { tool: 'export', slug: { en: 'video-to-gif', pl: 'wideo-na-gif' } },
  merge: { tool: 'media', slug: { en: 'merge-videos', pl: 'polacz-filmy' } },
  compress: { tool: 'export', slug: { en: 'compress-video', pl: 'zmniejsz-film' } },
  speed: { tool: 'cut', slug: { en: 'change-video-speed', pl: 'zmien-predkosc-filmu' } },
};

export const home = (locale: Locale) => (locale === 'pl' ? '/pl/' : '/');
export const editorPath = (locale: Locale) => (locale === 'pl' ? '/pl/edytor/' : '/editor/');
export const jobPath = (locale: Locale, id: JobId) => `${home(locale)}${JOB_ROUTES[id].slug[locale]}/`;
export const editorLink = (locale: Locale, tool: ToolId, extra = '') => `${editorPath(locale)}?tool=${tool}${extra}`;

export function jobBySlug(locale: Locale, slug: string): JobId | undefined {
  return JOB_IDS.find((id) => JOB_ROUTES[id].slug[locale] === slug);
}
