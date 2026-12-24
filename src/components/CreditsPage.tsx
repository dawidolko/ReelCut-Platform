/* Sources of the sample recordings: who made them, on what terms and what was changed. */
import { CREDITS, SOURCES } from '@/content/credits';
import { creditsPath, home } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';
import { Page } from './Page';

export function CreditsPage({ locale }: { locale: Locale }) {
  const t = CREDITS[locale];
  const { chrome } = SITE_COPY[locale];
  return (
    <Page locale={locale} altPath={creditsPath(locale === 'pl' ? 'en' : 'pl')}>
      <div className="wrap job-top">
        <nav aria-label={locale === 'pl' ? 'Jesteś tutaj' : 'You are here'} className="crumbs"><a href={home(locale)}>{chrome.home}</a><Icon name="right" size={14} /><span aria-current="page">{t.name}</span></nav>
        <h1>{t.h1}</h1>
        <p className="lead">{t.lead}</p>
      </div>
      <ul className="wrap srcs">
        {SOURCES.map((source) => (
          <li key={source.url}>
            <span className="srcs-p">{source.files === 'music' ? <Icon name="music" size={28} /> : source.files.split(', ').map((id) => <img key={id} src={source.picture ?? `/sample/${id}.webp`} alt="" width="512" height="288" loading="lazy" />)}</span>
            <div>
              <h2>{source.shows[locale]}</h2>
              <p lang="en">{source.title}</p>
              <dl>
                <div><dt>{t.head[1]}</dt><dd lang="en">{source.author}</dd></div>
                <div><dt>{t.head[2]}</dt><dd lang="en">{source.licence}</dd></div>
                <div><dt>{t.head[3]}</dt><dd>{source.changes[locale]}</dd></div>
              </dl>
              <p className="feat-l"><a href={source.url}>{t.open}</a>{source.origin && <a href={source.origin}>{t.source}</a>}</p>
            </div>
          </li>
        ))}
      </ul>
      <article className="wrap read">{t.note.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</article>
    </Page>
  );
}
