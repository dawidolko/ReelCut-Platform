/* Every page of the site with its language pair, generated from the same route table the pages use. */
import type { MetadataRoute } from 'next';
import { JOB_IDS, SITE, editorPath, home, jobPath } from '@/content/routes';
import type { Locale } from '@/lib/project';

export const dynamic = 'force-static';

const UPDATED = '2026-12-22';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: ((locale: Locale) => string)[] = [home, editorPath, ...JOB_IDS.map((id) => (locale: Locale) => jobPath(locale, id))];
  return pages.flatMap((path) =>
    (['en', 'pl'] as const).map((locale) => ({
      url: SITE + path(locale),
      lastModified: UPDATED,
      alternates: { languages: { en: SITE + path('en'), pl: SITE + path('pl'), 'x-default': SITE + path('en') } },
    })),
  );
}
