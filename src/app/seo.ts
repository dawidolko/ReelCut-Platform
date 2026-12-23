/* One place that builds the title, description, canonical, language pair and share card of a page. */
import type { Metadata } from 'next';
import type { Locale } from '@/lib/project';
import { SITE } from '@/content/routes';

export function pageMetadata(options: {
  locale: Locale;
  title: string;
  description: string;
  paths: Record<Locale, string>;
  card: string;
}): Metadata {
  const { locale, title, description, paths, card } = options;
  const url = SITE + paths[locale];
  const image = { url: `${SITE}/og/${card}-${locale}.jpg`, width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    alternates: { canonical: url, languages: { en: SITE + paths.en, pl: SITE + paths.pl, 'x-default': SITE + paths.en } },
    openGraph: { type: 'website', siteName: 'ReelCut', url, title, description, locale: locale === 'pl' ? 'pl_PL' : 'en_GB', images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
