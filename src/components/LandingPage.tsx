/* The home page in both languages: the bench in the hero, then each tool doing its job. */
import { Fragment } from 'react';
import { Page, JsonLd } from './Page';
import { Faq } from './Faq';
import { HeroBench } from './bench/HeroBench';
import { CaptionDemo, CropDemo, ShapesDemo, SilenceDemo } from './bench/demos';
import { SITE_COPY } from '@/content/site';
import { JOBS } from '@/content/jobs';
import { JOB_IDS, SITE, editorLink, editorPath, home, jobPath } from '@/content/routes';
import type { Locale } from '@/lib/project';

function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((word, i) => (
        <Fragment key={i}>
          <span style={{ ['--i' as string]: i }}>{word}</span>{' '}
        </Fragment>
      ))}
    </>
  );
}

function Heading({ title, body, href, link }: { title: string; body: string; href?: string; link?: string }) {
  return (
    <div>
      <h2 className="h-section">{title}</h2>
      <p className="lead mt-4">{body}</p>
      {href && (
        <a href={href} className="mt-3 inline-flex min-h-11 items-center font-semibold text-lamp underline underline-offset-4">
          {link}
        </a>
      )}
    </div>
  );
}

export function LandingPage({ locale }: { locale: Locale }) {
  const c = SITE_COPY[locale];
  const url = SITE + home(locale);
  return (
    <Page locale={locale} altPath={home(locale === 'en' ? 'pl' : 'en')}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebApplication',
              name: 'ReelCut',
              url,
              description: c.meta.description,
              applicationCategory: 'MultimediaApplication',
              operatingSystem: 'Any',
              inLanguage: locale,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
              author: { '@type': 'Person', name: 'Dawid Olko', url: 'https://dawidolko.pl' },
            },
            { '@type': 'FAQPage', mainEntity: c.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
          ],
        }}
      />

      <section className="lamp-glow overflow-clip pb-14 pt-10 sm:pt-16">
        <div className="wrap">
          <h1 className="h-hero kinetic max-w-[62rem]">
            <Words text={c.hero.h1} />
          </h1>
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-start">
            <div>
              <p className="lead">{c.hero.lead}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={editorPath(locale)} className="btn btn-lamp">
                  {c.hero.cta}
                </a>
                <a href={editorLink(locale, 'silence', '&sample=1')} className="btn">
                  {c.hero.sample}
                </a>
              </div>
              <p className="mt-5 text-sm text-text-4">{c.hero.facts}</p>
            </div>
            <HeroBench locale={locale} label={c.hero.bench} pause={c.hero.pause} play={c.hero.play} />
          </div>
        </div>
      </section>

      <div className="sprockets" aria-hidden="true" />

      <section id="tools" className="scroll-mt-16 py-20">
        <div className="wrap grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <Heading title={c.silence.title} body={c.silence.body} href={jobPath(locale, 'silence')} link={c.silence.link} />
          <SilenceDemo locale={locale} />
        </div>
      </section>

      <section className="border-y border-edge bg-panel py-20">
        <div className="wrap grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center">
          <div className="min-w-0 lg:order-2">
            <Heading title={c.captions.title} body={c.captions.body} href={jobPath(locale, 'subtitles')} link={c.captions.link} />
          </div>
          <CaptionDemo locale={locale} />
        </div>
      </section>

      <section className="py-20">
        <div className="wrap">
          <Heading title={c.crop.title} body={c.crop.body} href={jobPath(locale, 'crop')} link={c.crop.link} />
          <div className="mt-8">
            <CropDemo locale={locale} />
          </div>
        </div>
      </section>

      <section className="lamp-glow border-t border-edge py-20">
        <div className="wrap">
          <div className="mb-10">
            <Heading title={c.shapes.title} body={c.shapes.body} />
          </div>
          <ShapesDemo locale={locale} />
        </div>
      </section>

      <div className="sprockets" aria-hidden="true" />

      <section id="privacy" className="scroll-mt-16 py-20">
        <div className="wrap grid gap-8 lg:grid-cols-2">
          <h2 className="h-section">{c.privacy.title}</h2>
          <div className="space-y-4 text-lg text-text-3">
            {c.privacy.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-edge bg-panel py-16">
        <div className="wrap">
          <h2 className="h-section">{c.jobsTitle}</h2>
          <ul className="mt-8 border-t border-edge">
            {JOB_IDS.map((id) => (
              <li key={id} className="border-b border-edge">
                <a href={jobPath(locale, id)} className="group flex min-h-16 flex-col justify-center gap-x-8 py-3 sm:flex-row sm:items-center sm:justify-start">
                  <span className="font-display text-2xl font-bold text-text group-hover:text-lamp sm:w-[24rem]">{JOBS[locale][id].name}</span>
                  <span className="text-text-3">{JOBS[locale][id].summary}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="faq" className="scroll-mt-16 py-20">
        <div className="wrap max-w-3xl">
          <h2 className="h-section mb-8">{c.faqTitle}</h2>
          <Faq items={c.faq.map((f) => [f.q, f.a])} />
        </div>
      </section>
    </Page>
  );
}
