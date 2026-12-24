/* What works in which browser, with a check of the one in use. */
import { browsersPath, home, SITE, UPDATED, editorPath } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';
import { Last, Table } from './LandingPage';
import { JsonLd, Page } from './Page';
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
      <div className="wrap job-top">
        <nav aria-label={locale === 'pl' ? 'Jesteś tutaj' : 'You are here'} className="crumbs"><a href={home(locale)}>{chrome.home}</a><Icon name="right" size={14} /><span aria-current="page">{t.name}</span></nav>
        <h1>{t.h1}</h1>
        <p className="lead">{t.lead}</p>
      </div>
      <section className="wrap two"><div><h2>{t.here}</h2><p className="lead here-n">{t.hereNote}</p></div><ThisBrowser checks={t.checks} yes={t.yes} no={t.no} /></section>
      <section className="wrap sect"><div className="sect-h"><h2>{t.table.title}</h2></div><Table head={t.table.head} rows={t.table.rows} /></section>
      <section className="wrap sect"><div className="sect-h"><h2>{limits.title}</h2><p>{limits.body}</p></div><Table head={limits.head} rows={limits.rows} /></section>
      <article className="wrap read">{t.notes.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</article>
      <Last locale={locale} href={editorPath(locale)} />
    </Page>
  );
}
