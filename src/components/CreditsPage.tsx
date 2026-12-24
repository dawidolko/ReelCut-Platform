/* Sources of the sample recordings: who made them, on what terms and what was changed. */
import { CREDITS, SOURCES } from '@/content/credits';
import { creditsPath } from '@/content/routes';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';
import { Hero } from './Hero';
import { Page } from './Page';

export function CreditsPage({ locale }: { locale: Locale }) {
  const t = CREDITS[locale];
  return (
    <Page locale={locale} altPath={creditsPath(locale === 'pl' ? 'en' : 'pl')}>
      <Hero locale={locale} crumb={t.name} title={t.h1} lead={t.lead} kind="side">
        <img className="hero-p" src="/shots/frame-canal.webp" alt="" width="1280" height="534" fetchPriority="high" />
      </Hero>
      <div className="sect"><ul className="wrap srcs">
        {SOURCES.map((source) => (
          <li key={source.url}>
            <span className="srcs-p">{['music', 'score'].includes(source.files) ? <Icon name="music" size={72} /> : source.files.split(', ').map((id) => <img key={id} src={source.picture ?? `/sample/${id}.webp`} alt="" width="512" height="288" loading="lazy" />)}</span>
            <div>
              <h2>{source.shows[locale]}</h2>
              <p lang="en">{source.title}</p>
              <dl>
                <div><dt>{t.head[1]}</dt><dd lang="en">{source.author}</dd></div>
                <div><dt>{t.head[2]}</dt><dd lang="en">{source.terms ? <a href={source.terms}>{source.licence}</a> : source.licence}</dd></div>
                <div><dt>{t.head[3]}</dt><dd>{source.changes[locale]}</dd></div>
              </dl>
              <p className="feat-l"><a href={source.url}>{t.open}</a>{source.origin && <a href={source.origin}>{t.source}</a>}</p>
            </div>
          </li>
        ))}
      </ul></div>
      <article className="sect sect-2"><div className="wrap read">{t.note.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</div></article>
    </Page>
  );
}
