/* The frame every content page shares: skip link, header, main and footer. */
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';

export function Page({ locale, altPath, children }: { locale: Locale; altPath: string; children: React.ReactNode }) {
  return (
    <>
      <a href="#main-content" className="btn btn-lamp sr-only focus:not-sr-only focus:!absolute focus:left-3 focus:top-3 focus:z-[60]">
        {SITE_COPY[locale].chrome.skip}
      </a>
      <SiteHeader locale={locale} altPath={altPath} />
      <main id="main-content">{children}</main>
      <SiteFooter locale={locale} altPath={altPath} />
    </>
  );
}

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
