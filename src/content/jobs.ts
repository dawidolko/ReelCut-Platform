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
  trim: ['merge', 'silence', 'compress'], merge: ['trim', 'music', 'subtitles'], silence: ['subtitles', 'trim', 'audio'], speed: ['trim', 'mute', 'gif'],
  crop: ['subtitles', 'rotate', 'compress'], subtitles: ['crop', 'silence', 'greenscreen'], greenscreen: ['crop', 'subtitles', 'record'], rotate: ['crop', 'trim', 'compress'],
  music: ['mute', 'audio', 'silence'], mute: ['music', 'audio', 'trim'], audio: ['mute', 'silence', 'music'], compress: ['trim', 'gif', 'crop'], gif: ['trim', 'speed', 'compress'], record: ['trim', 'silence', 'subtitles'],
};

export const JOBS: Record<Locale, Record<JobId, Job>> = { en: jobsEn, pl: jobsPl };
