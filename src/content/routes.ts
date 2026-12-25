/* Every address on the site, in both languages: the editor and one page per job people search for. */
import type { Locale } from '../lib/project.ts';

export const SITE = 'https://reelcut.dawidolko.pl';
/** Date of the last change to the texts, for the sitemap. */
export const UPDATED = '2026-12-25';

export const JOB_GROUPS = {
  talk: ['words', 'clips', 'subtitles', 'silence'],
  picture: ['trim', 'merge', 'speed', 'crop', 'rotate', 'greenscreen'],
  sound: ['noise', 'music', 'mute', 'audio'],
  save: ['compress', 'gif', 'record'],
} as const;
export type GroupId = keyof typeof JOB_GROUPS;
export type JobId = (typeof JOB_GROUPS)[GroupId][number];
export const JOB_IDS: JobId[] = Object.values(JOB_GROUPS).flat();

/** `open` is the state the editor starts in when the page sends somebody there. */
export const JOB_ROUTES: Record<JobId, { open: string; slug: Record<Locale, string> }> = {
  words: { open: 'tool=transcript', slug: { en: 'edit-video-by-text', pl: 'montaz-filmu-przez-tekst' } },
  clips: { open: 'tool=clips', slug: { en: 'make-shorts-from-long-video', pl: 'shorty-z-dlugiego-filmu' } },
  noise: { open: 'tool=sound', slug: { en: 'remove-noise-from-video', pl: 'usun-szum-z-nagrania' } },
  trim: { open: 'tool=media', slug: { en: 'trim-video', pl: 'przytnij-film-online' } },
  merge: { open: 'tool=media', slug: { en: 'merge-videos', pl: 'polacz-filmy' } },
  silence: { open: 'tool=silence', slug: { en: 'remove-silence-from-video', pl: 'usun-cisze-z-filmu' } },
  speed: { open: 'tool=speed', slug: { en: 'change-video-speed', pl: 'zmien-predkosc-filmu' } },
  crop: { open: 'tool=templates', slug: { en: 'crop-video-to-9-16', pl: 'przytnij-wideo-do-9-16' } },
  subtitles: { open: 'tool=captions', slug: { en: 'add-subtitles-to-video', pl: 'dodaj-napisy-do-filmu' } },
  greenscreen: { open: 'tool=media', slug: { en: 'green-screen-video', pl: 'usun-zielone-tlo-z-filmu' } },
  rotate: { open: 'tool=media', slug: { en: 'rotate-video', pl: 'obroc-film' } },
  music: { open: 'tool=sound', slug: { en: 'add-music-to-video', pl: 'dodaj-muzyke-do-filmu' } },
  mute: { open: 'tool=media', slug: { en: 'mute-video', pl: 'wycisz-film' } },
  audio: { open: 'tool=export&as=sound', slug: { en: 'extract-audio-from-video', pl: 'wyodrebnij-dzwiek-z-filmu' } },
  compress: { open: 'tool=export', slug: { en: 'compress-video', pl: 'zmniejsz-film' } },
  gif: { open: 'tool=export&as=gif', slug: { en: 'video-to-gif', pl: 'wideo-na-gif' } },
  record: { open: 'tool=record', slug: { en: 'screen-recorder', pl: 'nagrywanie-ekranu-online' } },
};

export const home = (locale: Locale) => (locale === 'pl' ? '/pl/' : '/');
export const editorPath = (locale: Locale) => (locale === 'pl' ? '/pl/edytor/' : '/editor/');
/** Jobs about the picture are shown and tried on the trailer, jobs about speech and sound on the rocket launch. */
export const FILM_JOBS: readonly JobId[] = ['trim', 'merge', 'speed', 'crop', 'rotate', 'compress', 'gif'];
/** The sample a guide is tried on: the trailer, the green screen or the rocket launch. */
export const sampleOf = (id: JobId) => (id === 'greenscreen' ? 'green' : FILM_JOBS.includes(id) ? 'film' : '1');
export const jobPath = (locale: Locale, id: JobId) => `${home(locale)}${JOB_ROUTES[id].slug[locale]}/`;
export const browsersPath = (locale: Locale) => (locale === 'pl' ? '/pl/przegladarki/' : '/browsers/');
export const creditsPath = (locale: Locale) => (locale === 'pl' ? '/pl/zrodla/' : '/credits/');
export const editorLink = (locale: Locale, query = '') => `${editorPath(locale)}${query ? `?${query}` : ''}`;

export function jobBySlug(locale: Locale, slug: string): JobId | undefined {
  return JOB_IDS.find((id) => JOB_ROUTES[id].slug[locale] === slug);
}
