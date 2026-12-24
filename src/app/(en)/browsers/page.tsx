/* The English page about browsers. */
import { pageMetadata } from '@/app/seo';
import { BrowsersPage } from '@/components/BrowsersPage';
import { browsersPath } from '@/content/routes';
import { SITE_COPY } from '@/content/site';

export const metadata = pageMetadata({ locale: 'en', ...SITE_COPY.en.browsers.meta, paths: { en: browsersPath('en'), pl: browsersPath('pl') }, card: 'browsers' });

export default function Page() {
  return <BrowsersPage locale="en" />;
}
