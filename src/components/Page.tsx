/* The frame every content page shares: skip link, header, main and footer. */
import '@/ui/ui.css';
import '@/app/site.css';
import { JOBS } from '@/content/jobs';
import type { JobId } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

/** Only the words the menu shows, so the full page texts stay out of the script. */
const menuNames = (locale: Locale) => Object.fromEntries(Object.entries(JOBS[locale]).map(([id, job]) => [id, { name: job.name, summary: job.summary }])) as Record<JobId, { name: string; summary: string }>;

export function Page({ locale, altPath, current, children }: { locale: Locale; altPath: string; current?: JobId; children: React.ReactNode }) {
  const { chrome, groups } = SITE_COPY[locale];
  return (
    <>
      <a href="#main-content" className="b b-main skip">{chrome.skip}</a>
      <SiteHeader locale={locale} altPath={altPath} current={current} names={menuNames(locale)} t={chrome} groups={groups} />
      <main id="main-content" tabIndex={-1}>{children}</main>
      <SiteFooter locale={locale} altPath={altPath} />
    </>
  );
}

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
