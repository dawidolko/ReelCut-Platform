/* Every page of the site with its language pair, generated from the same route table the pages use. */
import type { MetadataRoute } from 'next';
import { browsersPath, creditsPath, JOB_IDS, SITE, UPDATED, editorPath, home, jobPath } from '@/content/routes';
import type { Locale } from '@/lib/project';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: ((locale: Locale) => string)[] = [home, editorPath, browsersPath, creditsPath, ...JOB_IDS.map((id) => (locale: Locale) => jobPath(locale, id))];
  return pages.flatMap((path) =>
    (['en', 'pl'] as const).map((locale) => ({
      url: SITE + path(locale),
      lastModified: UPDATED,
      alternates: { languages: { en: SITE + path('en'), pl: SITE + path('pl'), 'x-default': SITE + path('en') } },
    })),
  );
}
