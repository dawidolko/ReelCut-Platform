/* The home page: the working product first, then what it does, on what, and with which limits.
   SIZES: Natural sizes of the pictures of each function, so the page never jumps.
   TILES: The functions a frame of the film can show, large; every other one is in the index under them.
   Said: The words of the commentator as they stand before the film has loaded. */
import { JOBS } from '@/content/jobs';
import { browsersPath, creditsPath, editorLink, editorPath, home, JOB_GROUPS, JOB_ROUTES, jobPath, sampleOf, SITE, type GroupId, type JobId } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import { TALK } from '@/editor/engine/sample';
import type { Locale } from '@/lib/project';
import { findMarks } from '@/lib/transcript';
import { Icon } from '@/ui/Icon';
import { Faq, faqData } from './Faq';
import { Hero } from './Hero';
import { Live } from './Live';
import { Loop } from './Loop';
import { JsonLd } from './JsonLd';
import { Page } from './Page';
import { Start } from './Start';

const SIZES: Record<string, [number, number]> = { subtitles: [1280, 720], clips: [540, 960], greenscreen: [1280, 720] };

const TILES: [JobId, string][] = [['subtitles', 'frame-count'], ['clips', 'tall-2'], ['words', 'frame-crew'], ['greenscreen', 'green-before'], ['crop', 'frame-dome'], ['trim', 'frame-canal']];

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
      <Hero
        locale={locale} title={t.hero.h1} lead={t.hero.lead} kind="film"
        cta={<><Start locale={locale} choose={t.hero.choose} drop={t.hero.drop} /><a className="b b-52 b-line" href={editorPath(locale)}>{t.hero.cta}</a></>}
      >
        <Live locale={locale} t={t.live} words={<Said />} />
        <div className="film-n"><p>{t.live.credit}</p><p><a href={editorLink(locale, 'sample=1&tool=transcript')}>{t.live.open}</a><a href={creditsPath(locale)}>{t.live.sources}</a></p></div>
      </Hero>

      <section className="sect dark trailer">
        <div className="wrap">
          <div className="sect-h"><h2>{t.trailer.title}</h2><p>{t.trailer.body}</p></div>
          <Loop name={`trailer-${locale}`} alt={t.trailer.alt} pause={t.way.pause} play={t.way.play} size={[1920, 800]} sound={t.live} />
          <div className="film-n"><p>{t.trailer.credit}</p><p><a href={editorLink(locale, 'sample=film')}>{t.trailer.open}</a><a href={creditsPath(locale)}>{t.live.sources}</a></p></div>
        </div>
      </section>

      <section id="tools" className="sect dark">
        <div className="wrap">
          <div className="sect-h"><h2>{t.tools.title}</h2><p>{t.tools.body}</p></div>
          <ul className="tiles">
            {TILES.map(([id, picture]) => (
              <li key={id} className={`tile tile-${id}`}>
                <a href={jobPath(locale, id)}>
                  <img src={`/shots/${picture}.webp`} alt="" loading="lazy" />
                  {(id === 'crop' || id === 'trim') && <i aria-hidden="true" />}
                  <span><b>{JOBS[locale][id].name}</b><small>{JOBS[locale][id].summary}</small></span>
                  <em><Icon name="arrow" /></em>
                </a>
              </li>
            ))}
          </ul>
          <dl className="index">
            {(Object.entries(JOB_GROUPS) as [GroupId, readonly JobId[]][]).map(([group, ids]) => (
              <div key={group}><dt>{t.groups[group]}</dt><dd>{ids.map((id) => <a key={id} href={jobPath(locale, id)}>{JOBS[locale][id].name}</a>)}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <section className="sect way">
        <div className="wrap">
          <div className="sect-h"><h2>{t.way.title}</h2><p>{t.way.body}</p></div>
          <div className="way-in">
            <div>
              <ol className="way-s">{t.way.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
              <p className="way-l"><a className="b b-52 b-main" href={editorLink(locale, 'tour=1')}>{t.way.learn}<Icon name="arrow" /></a><span>{t.way.learnNote}</span></p>
            </div>
            <Loop name={`way-${locale}`} alt={t.way.alt} pause={t.way.pause} play={t.way.play} />
          </div>
        </div>
      </section>

      {t.features.map((feature) => (
        <section key={feature.job} className={`sect feat feat-${feature.job}${feature.job === 'subtitles' ? ' dark' : ''}`}>
          <div className="feat-in">
            <div className="wrap sect-h">
              <h2>{feature.title}</h2>
              <div>
                <p>{feature.body}</p>
                <p className="feat-l"><a className="b b-44 b-line" href={editorLink(locale, `${JOB_ROUTES[feature.job].open}&sample=${sampleOf(feature.job)}`)}>{t.live.open}</a><a href={jobPath(locale, feature.job)}>{feature.link}</a></p>
              </div>
            </div>
            <a className="pics" href={jobPath(locale, feature.job)} tabIndex={-1}>
              {feature.shots.map(([name, alt]) => <span key={name}><img src={`/shots/${name}.webp`} alt={alt} width={SIZES[feature.job][0]} height={SIZES[feature.job][1]} loading="lazy" /></span>)}
            </a>
          </div>
        </section>
      ))}

      <section id="phone" className="sect dark phone">
        <div className="wrap phone-in">
          <div><h2>{t.phone.title}</h2><p>{t.phone.body}</p></div>
          <div className="phones">{t.phone.shots.map(([name, alt]) => <img key={name} src={`/shots/phone-${name}-${locale}.webp`} alt={alt} width="390" height="780" loading="lazy" />)}</div>
        </div>
      </section>

      <section className="sect">
        <div className="wrap">
          <div className="sect-h"><h2>{t.functions.title}</h2><p>{t.functions.body} <a href={browsersPath(locale)}>{t.browsers.h1}</a></p></div>
          <Table head={t.functions.head} rows={t.functions.rows} />
        </div>
      </section>
      <section id="privacy" className="sect dark privacy">
        <div className="wrap two"><h2>{t.privacy.title}</h2><div className="prose">{t.privacy.body.map((text) => <p key={text}>{text}</p>)}</div></div>
      </section>
      <section id="faq" className="sect"><div className="wrap two"><h2>{t.faq.title}</h2><Faq items={t.faq.items} /></div></section>
      <Last locale={locale} href={editorPath(locale)} />
    </Page>
  );
}

export function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="table" tabIndex={0} role="region" aria-label={head.join(', ')}>
      <table>
        <thead><tr>{head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row[0]}>{row.map((cell, i) => (i ? <td key={i} data-label={head[i]}>{cell}</td> : <th key={i} scope="row">{cell}</th>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function Last({ locale, href, label }: { locale: Locale; href: string; label?: string }) {
  const t = SITE_COPY[locale];
  return (
    <section className="last dark">
      <img src="/shots/frame-launch.webp" alt="" width="1920" height="800" loading="lazy" />
      <div className="wrap"><div><h2>{t.last.title}</h2><p>{t.last.body}</p><a className="b b-52 b-main" href={href}>{label ?? t.hero.cta}<Icon name="arrow" /></a></div></div>
    </section>
  );
}
