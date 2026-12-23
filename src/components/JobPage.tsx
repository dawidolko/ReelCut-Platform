/* A landing page for one job: what it does, the tool at work, steps, details and answers. */
import { Page, JsonLd } from './Page';
import { Faq } from './Faq';
import { CaptionDemo, CropDemo, ShapesDemo, SilenceDemo } from './bench/demos';
import { HeroBench } from './bench/HeroBench';
import { JOBS } from '@/content/jobs';
import { SITE_COPY } from '@/content/site';
import { JOB_IDS, JOB_ROUTES, SITE, editorLink, home, jobPath, type JobId } from '@/content/routes';
import type { Locale } from '@/lib/project';

const LABELS = {
  en: { home: 'Home', sample: 'Try it with a sample clip', faq: 'Questions', more: 'Other jobs', crumbs: 'Breadcrumb' },
  pl: { home: 'Strona główna', sample: 'Sprawdź na przykładzie', faq: 'Pytania', more: 'Inne zadania', crumbs: 'Okruszki' },
};

function Demo({ id, locale }: { id: JobId; locale: Locale }) {
  const c = SITE_COPY[locale].hero;
  if (id === 'silence') return <SilenceDemo locale={locale} />;
  if (id === 'subtitles') return <CaptionDemo locale={locale} />;
  if (id === 'crop') return <CropDemo locale={locale} />;
  if (id === 'compress') return <ShapesDemo locale={locale} />;
  return <HeroBench locale={locale} label={c.bench} pause={c.pause} play={c.play} />;
}

export function JobPage({ locale, id }: { locale: Locale; id: JobId }) {
  const job = JOBS[locale][id];
  const t = LABELS[locale];
  const tool = JOB_ROUTES[id].tool;
  const extra = id === 'gif' ? '&format=gif' : '';
  const url = SITE + jobPath(locale, id);
  return (
    <Page locale={locale} altPath={jobPath(locale === 'en' ? 'pl' : 'en', id)}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebApplication',
              name: `ReelCut: ${job.name}`,
              url,
              description: job.description,
              applicationCategory: 'MultimediaApplication',
              operatingSystem: 'Any',
              inLanguage: locale,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: t.home, item: SITE + home(locale) },
                { '@type': 'ListItem', position: 2, name: job.name, item: url },
              ],
            },
            { '@type': 'HowTo', name: job.stepsTitle, step: job.steps.map(([name, text]) => ({ '@type': 'HowToStep', name, text })) },
            { '@type': 'FAQPage', mainEntity: job.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
          ],
        }}
      />
      <section className="lamp-glow overflow-clip pb-16 pt-6">
        <div className="wrap">
          <nav aria-label={t.crumbs} className="text-sm text-text-3">
            <a href={home(locale)} className="inline-flex min-h-11 items-center underline underline-offset-4">
              {t.home}
            </a>
            <span aria-hidden="true"> / </span>
            <span aria-current="page">{job.name}</span>
          </nav>
          <h1 className="h-hero mt-4">{job.h1}</h1>
          <p className="lead mt-5">{job.lead}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={editorLink(locale, tool, extra)} className="btn btn-lamp">
              {job.action}
            </a>
            <a href={editorLink(locale, tool, `${extra}&sample=1`)} className="btn">
              {t.sample}
            </a>
          </div>
          <div className="mt-10 max-w-4xl">
            <Demo id={id} locale={locale} />
          </div>
        </div>
      </section>

      <div className="sprockets" aria-hidden="true" />

      <div className="wrap grid gap-12 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section>
          <h2 className="font-display text-3xl font-bold">{job.stepsTitle}</h2>
          <ol className="mt-6 border-l-2 border-edge-2">
            {job.steps.map(([name, text]) => (
              <li key={name} className="relative pb-6 pl-6 before:absolute before:-left-[7px] before:top-2 before:h-3 before:w-3 before:rotate-45 before:bg-lamp last:pb-0">
                <h3 className="font-display text-xl font-bold">{name}</h3>
                <p className="text-text-3">{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="space-y-10">
          {job.sections.map(([title, body]) => (
            <section key={title}>
              <h2 className="font-display text-2xl font-bold">{title}</h2>
              <p className="mt-2 text-text-3">{body}</p>
            </section>
          ))}
        </div>
      </div>

      <section className="border-t border-edge py-16">
        <div className="wrap max-w-3xl">
          <h2 className="mb-6 font-display text-3xl font-bold">{t.faq}</h2>
          <Faq items={job.faq} />
        </div>
      </section>

      <nav aria-label={t.more} className="border-t border-edge bg-panel py-12">
        <div className="wrap">
          <h2 className="font-display text-2xl font-bold">{t.more}</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {JOB_IDS.filter((other) => other !== id).map((other) => (
              <li key={other}>
                <a href={jobPath(locale, other)} className="btn">
                  {JOBS[locale][other].name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </Page>
  );
}
