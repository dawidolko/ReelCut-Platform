/* One page per job: what to do, the settings that matter, a table, answers, and a way into the editor in the right state. */
import { JOBS, RELATED } from '@/content/jobs';
import { editorLink, home, JOB_ROUTES, jobPath, SITE, UPDATED, type JobId } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';
import { Faq, faqData } from './Faq';
import { Last, Table } from './LandingPage';
import { JsonLd, Page } from './Page';

const WORDS = { en: { steps: 'Step by step', faq: 'Questions', related: 'Often done next', path: 'You are here', sample: 'Try it on the sample' }, pl: { steps: 'Krok po kroku', faq: 'Pytania', related: 'Co zwykle robi się potem', path: 'Jesteś tutaj', sample: 'Wypróbuj na przykładzie' } };

export function JobPage({ locale, id }: { locale: Locale; id: JobId }) {
  const job = JOBS[locale][id];
  const w = WORDS[locale];
  const { chrome } = SITE_COPY[locale];
  const other: Locale = locale === 'pl' ? 'en' : 'pl';
  const url = SITE + jobPath(locale, id);
  const open = editorLink(locale, JOB_ROUTES[id].open);
  return (
    <Page locale={locale} altPath={jobPath(other, id)} current={id}>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebPage', '@id': url, url, name: job.title, description: job.description, inLanguage: locale, dateModified: UPDATED, primaryImageOfPage: `${SITE}/shots/${id}-${locale}.webp`, isPartOf: { '@id': `${SITE}/#site` } },
          { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: chrome.home, item: SITE + home(locale) }, { '@type': 'ListItem', position: 2, name: job.name, item: url }] },
          { '@type': 'HowTo', name: job.h1, step: job.steps.map(([name, text], i) => ({ '@type': 'HowToStep', position: i + 1, name, text })) },
          faqData(job.faq),
        ],
      }} />
      <div className="wrap job-top">
        <nav aria-label={w.path} className="crumbs"><a href={home(locale)}>{chrome.home}</a><Icon name="right" size={14} /><span aria-current="page">{job.name}</span></nav>
        <h1>{job.h1}</h1>
        <p className="lead">{job.lead}</p>
        <p className="cta"><a className="b b-52 b-main" href={open}>{job.action}</a><a className="b b-52 b-line" href={`${open}&sample=1`}>{w.sample}</a></p>
      </div>
      <div className="wrap"><picture><source media="(max-width: 700px)" srcSet={`/shots/${id}-${locale}-m.webp`} /><img className="job-shot" src={`/shots/${id}-${locale}.webp`} alt={job.alt} width="1200" height="750" fetchPriority="high" /></picture></div>
      <section className="wrap sect two">
        <h2>{w.steps}</h2>
        <ol className="steps">{job.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </section>
      <article className="wrap read">
        {job.sections.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
        <section><h2>{job.table.title}</h2><Table head={job.table.head} rows={job.table.rows} /></section>
        <section><h2>{w.faq}</h2><Faq items={job.faq} /></section>
      </article>
      <section className="wrap sect">
        <h2>{w.related}</h2>
        <ul className="rel">
          {RELATED[id].map((next) => <li key={next}><a href={jobPath(locale, next)}><img src={`/shots/${next}-${locale}-m.webp`} alt="" width="700" height="525" loading="lazy" /><b>{JOBS[locale][next].name}</b><span>{JOBS[locale][next].summary}</span></a></li>)}
        </ul>
      </section>
      <Last locale={locale} href={open} label={job.action} />
    </Page>
  );
}
