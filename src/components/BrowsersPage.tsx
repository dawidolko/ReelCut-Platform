/* What works in which browser, with a check of the one in use. */
import { browsersPath, home, SITE, UPDATED, editorPath } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Hero } from './Hero';
import { Last, Table } from './LandingPage';
import { JsonLd } from './JsonLd';
import { Page } from './Page';
import { ThisBrowser } from './ThisBrowser';

export function BrowsersPage({ locale }: { locale: Locale }) {
  const { browsers: t, chrome, limits } = SITE_COPY[locale];
  const url = SITE + browsersPath(locale);
  return (
    <Page locale={locale} altPath={browsersPath(locale === 'pl' ? 'en' : 'pl')}>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebPage', '@id': url, url, name: t.meta.title, description: t.meta.description, inLanguage: locale, dateModified: UPDATED, isPartOf: { '@id': `${SITE}/#site` } },
          { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: chrome.home, item: SITE + home(locale) }, { '@type': 'ListItem', position: 2, name: t.name, item: url }] },
        ],
      }} />
      <Hero locale={locale} crumb={t.name} title={t.h1} lead={t.lead} kind="side">
        <div className="here-in dark"><h2>{t.here}</h2><p>{t.hereNote}</p><ThisBrowser checks={t.checks} yes={t.yes} no={t.no} /></div>
      </Hero>
      <section className="sect"><div className="wrap"><div className="sect-h"><h2>{t.table.title}</h2></div><Table head={t.table.head} rows={t.table.rows} /></div></section>
      <section className="sect dark"><div className="wrap"><div className="sect-h"><h2>{limits.title}</h2><p>{limits.body}</p></div><Table head={limits.head} rows={limits.rows} /></div></section>
      <article className="sect"><div className="wrap read">{t.notes.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</div></article>
      <Last locale={locale} href={editorPath(locale)} />
    </Page>
  );
}
