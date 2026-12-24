/* The home page: the working product first, then what it does, on what, and with which limits. */
import { JOBS } from '@/content/jobs';
import { browsersPath, creditsPath, editorLink, editorPath, home, JOB_GROUPS, JOB_ROUTES, jobPath, SITE, type GroupId, type JobId } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import { TALK } from '@/editor/engine/sample';
import type { Locale } from '@/lib/project';
import { findMarks } from '@/lib/transcript';
import { Icon } from '@/ui/Icon';
import { Faq, faqData } from './Faq';
import { Live } from './Live';
import { Loop } from './Loop';
import { JsonLd, Page } from './Page';
import { Start } from './Start';

/** Natural sizes of the pictures of each function, so the page never jumps. */
const SIZES: Record<string, [number, number]> = { subtitles: [1280, 720], clips: [540, 960], greenscreen: [1280, 720] };

/** The words of the interview as they stand before the film has loaded. */
function Said() {
  const marks = findMarks(TALK.words, 'en');
  return TALK.words.map((word, i) => {
    const pause = TALK.words[i + 1] ? TALK.words[i + 1].start - word.end : 0;
    return <span key={word.id}><span className={`fw${marks.has(i) ? ' mark' : ''}`}>{word.text}</span> {pause >= 0.7 && <i className="film-gap num">{pause.toFixed(1)} s</i>} </span>;
  });
}

export function LandingPage({ locale }: { locale: Locale }) {
  const t = SITE_COPY[locale];
  const other: Locale = locale === 'pl' ? 'en' : 'pl';
  return (
    <Page locale={locale} altPath={home(other)}>
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'ReelCut', url: SITE + home(locale), inLanguage: locale },
          { '@type': 'SoftwareApplication', name: 'ReelCut', url: SITE + editorPath(locale), description: t.meta.description, applicationCategory: 'MultimediaApplication', operatingSystem: 'Any modern browser', image: `${SITE}/og/home-${locale}.jpg`, inLanguage: ['en', 'pl'], license: 'https://opensource.org/licenses/MIT', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, author: { '@type': 'Person', name: 'Dawid Olko', url: 'https://dawidolko.pl' } },
          faqData(t.faq.items),
        ],
      }} />
      <div className="wrap hero">
        <section className="hero-h">
          <h1>{t.hero.h1}</h1>
          <p className="lead">{t.hero.lead}</p>
          <div className="cta"><Start locale={locale} choose={t.hero.choose} drop={t.hero.drop} /><a className="b b-52 b-line" href={editorPath(locale)}>{t.hero.cta}</a></div>
        </section>
        <div className="hero-f">
          <Live locale={locale} t={t.live} words={<Said />} />
          <p className="film-n">{t.live.credit} <a href={creditsPath(locale)}>{t.live.sources}</a> <a href={editorLink(locale, 'sample=1&tool=transcript')}>{t.live.open}</a></p>
        </div>
      </div>

      <section className="wrap sect way">
        <div className="sect-h"><h2>{t.way.title}</h2><p>{t.way.body}</p></div>
        <ol className="way-s">{t.way.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
        <Loop name={`way-${locale}`} alt={t.way.alt} pause={t.way.pause} play={t.way.play} />
      </section>

      <section id="tools" className="wrap sect">
        <div className="sect-h"><h2>{t.tools.title}</h2><p>{t.tools.body}</p></div>
        <div className="jobs">
          {(Object.entries(JOB_GROUPS) as [GroupId, readonly JobId[]][]).map(([group, ids]) => (
            <div key={group}>
              <h3>{t.groups[group]}</h3>
              <ul>{ids.map((id) => <li key={id}><a href={jobPath(locale, id)}><b>{JOBS[locale][id].name}</b><span>{JOBS[locale][id].summary}</span><Icon name="right" size={16} /></a></li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      {t.features.map((feature) => (
        <section key={feature.job} className={`wrap sect feat-${feature.job}`}>
          <div className="sect-h">
            <h2>{feature.title}</h2>
            <div>
              <p>{feature.body}</p>
              <p className="feat-l"><a href={jobPath(locale, feature.job)}>{feature.link}</a><a href={editorLink(locale, `${JOB_ROUTES[feature.job].open}&sample=1`)}>{t.hero.cta}</a></p>
            </div>
          </div>
          <a className="pics" href={jobPath(locale, feature.job)} tabIndex={-1}>
            {feature.shots.map(([name, alt]) => <span key={name}><img src={`/shots/${name}.webp`} alt={alt} width={SIZES[feature.job][0]} height={SIZES[feature.job][1]} loading="lazy" /></span>)}
          </a>
        </section>
      ))}

      <section id="phone" className="band">
        <div className="wrap">
          <div className="sect-h"><h2>{t.phone.title}</h2><p>{t.phone.body}</p></div>
          <div className="phones">{t.phone.shots.map(([name, alt]) => <img key={name} src={`/shots/phone-${name}-${locale}.webp`} alt={alt} width="390" height="780" loading="lazy" />)}</div>
        </div>
      </section>

      <section className="wrap sect">
        <div className="sect-h"><h2>{t.functions.title}</h2><p>{t.functions.body} <a href={browsersPath(locale)}>{t.browsers.h1}</a></p></div>
        <Table head={t.functions.head} rows={t.functions.rows} />
      </section>
      <section id="privacy" className="wrap sect two">
        <h2>{t.privacy.title}</h2>
        <div className="prose">{t.privacy.body.map((text) => <p key={text}>{text}</p>)}</div>
      </section>
      <section id="faq" className="wrap sect two"><h2>{t.faq.title}</h2><Faq items={t.faq.items} /></section>
      <Last locale={locale} href={editorPath(locale)} />
    </Page>
  );
}

export function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="table" tabIndex={0} role="region" aria-label={head.join(', ')}>
      <table>
        <thead><tr>{head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row[0]}>{row.map((cell, i) => (i ? <td key={cell} data-label={head[i]}>{cell}</td> : <th key={cell} scope="row">{cell}</th>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function Last({ locale, href, label }: { locale: Locale; href: string; label?: string }) {
  const t = SITE_COPY[locale];
  return (
    <section className="last">
      <div className="wrap"><div><h2>{t.last.title}</h2><p>{t.last.body}</p></div><a className="b b-52 b-main" href={href}>{label ?? t.hero.cta}</a></div>
    </section>
  );
}
