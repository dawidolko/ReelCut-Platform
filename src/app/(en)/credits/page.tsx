/* The English page with the sources of the sample recordings. */
import { pageMetadata } from '@/app/seo';
import { CreditsPage } from '@/components/CreditsPage';
import { CREDITS } from '@/content/credits';
import { creditsPath } from '@/content/routes';

export const metadata = pageMetadata({ locale: 'en', ...CREDITS.en.meta, paths: { en: creditsPath('en'), pl: creditsPath('pl') }, card: 'home' });

export default function Page() {
  return <CreditsPage locale="en" />;
}
