/* The editor route in both languages: metadata and structured data around the client editor. */
import { Editor } from './Editor';
import { EDITOR_COPY } from './strings';
import { JsonLd } from '@/components/Page';
import { SITE, editorPath } from '@/content/routes';
import type { Locale } from '@/lib/project';
import { pageMetadata } from '@/app/seo';

const META = {
  en: { title: 'Free online video editor, no upload | ReelCut', description: 'Edit video in your browser: trim, cut silence, crop 9:16, captions, music, MP4 and GIF export. Autosaved on your device, nothing uploaded.' },
  pl: { title: 'Edytor wideo online za darmo | ReelCut', description: 'Montuj w przeglądarce: cięcie, usuwanie ciszy, kadr 9:16, napisy, muzyka, eksport MP4 i GIF. Zapis na urządzeniu, bez wysyłania.' },
};

export const editorMetadata = (locale: Locale) =>
  pageMetadata({ locale, ...META[locale], paths: { en: editorPath('en'), pl: editorPath('pl') }, card: 'editor' });

export function EditorPage({ locale }: { locale: Locale }) {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: `ReelCut: ${EDITOR_COPY[locale].h1}`,
          url: SITE + editorPath(locale),
          description: META[locale].description,
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Any',
          inLanguage: locale,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        }}
      />
      <Editor locale={locale} />
    </>
  );
}
