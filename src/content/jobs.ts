/* The job pages: shared shape, related pages and both languages together. */
import type { Locale } from '../lib/project.ts';
import type { JobId } from './routes.ts';
import { jobsEn } from './jobs.en.ts';
import { jobsPl } from './jobs.pl.ts';

export type Job = {
  /** Short name for menus and breadcrumbs. */
  name: string;
  summary: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  action: string;
  alt: string;
  steps: [string, string][];
  sections: [string, string][];
  table: { title: string; head: string[]; rows: string[][] };
  faq: [string, string][];
};

export const RELATED: Record<JobId, JobId[]> = {
  words: ['subtitles', 'silence', 'clips'], clips: ['words', 'crop', 'subtitles'], noise: ['silence', 'music', 'words'],
  trim: ['merge', 'silence', 'compress'], merge: ['trim', 'music', 'subtitles'], silence: ['words', 'noise', 'subtitles'], speed: ['trim', 'mute', 'gif'],
  crop: ['clips', 'rotate', 'greenscreen'], subtitles: ['words', 'crop', 'clips'], greenscreen: ['crop', 'subtitles', 'record'], rotate: ['crop', 'trim', 'compress'],
  music: ['noise', 'mute', 'audio'], mute: ['music', 'audio', 'trim'], audio: ['mute', 'silence', 'music'], compress: ['trim', 'gif', 'crop'], gif: ['trim', 'speed', 'compress'], record: ['words', 'silence', 'trim'],
};

export const JOBS: Record<Locale, Record<JobId, Job>> = { en: jobsEn, pl: jobsPl };
