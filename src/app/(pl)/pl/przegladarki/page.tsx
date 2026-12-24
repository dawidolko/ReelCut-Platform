/* The Polish page about browsers. */
import { pageMetadata } from '@/app/seo';
import { BrowsersPage } from '@/components/BrowsersPage';
import { browsersPath } from '@/content/routes';
import { SITE_COPY } from '@/content/site';

export const metadata = pageMetadata({ locale: 'pl', ...SITE_COPY.pl.browsers.meta, paths: { en: browsersPath('en'), pl: browsersPath('pl') }, card: 'browsers' });

export default function Page() {
  return <BrowsersPage locale="pl" />;
}
