/* The Polish home page. */
import { LandingPage } from '@/components/LandingPage';
import { SITE_COPY } from '@/content/site';
import { home } from '@/content/routes';
import { pageMetadata } from '@/app/seo';

export const metadata = pageMetadata({
  locale: 'pl',
  ...SITE_COPY.pl.meta,
  paths: { en: home('en'), pl: home('pl') },
  card: 'home',
});

export default function Page() {
  return <LandingPage locale="pl" />;
}
