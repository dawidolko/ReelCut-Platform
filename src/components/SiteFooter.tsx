/* The footer: every page of the site, the author, support, the install button, and the name across the whole window with the cut of the mark in it. */
import { JOBS } from '@/content/jobs';
import { browsersPath, creditsPath, editorPath, home, JOB_GROUPS, jobPath, type GroupId, type JobId } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Logo } from './Logo';
import SupportLinks from './support/SupportLinks';

export function SiteFooter({ locale, altPath }: { locale: Locale; altPath: string }) {
  const { chrome: t, groups } = SITE_COPY[locale];
  return (
    <footer className="foot dark">
      <div className="wrap">
        <div className="foot-top">
          <div className="foot-me">
            <a href={home(locale)} className="nav-logo"><Logo /></a>
            <p>{t.footerLine}</p>
            <SupportLinks text={t.support} />
          </div>
          <nav aria-label={t.allTools} className="foot-nav">
            {(Object.entries(JOB_GROUPS) as [GroupId, readonly JobId[]][]).map(([group, ids]) => (
              <div key={group}>
                <h2>{groups[group]}</h2>
                <ul>{ids.map((id) => <li key={id}><a href={jobPath(locale, id)}>{JOBS[locale][id].name}</a></li>)}</ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="foot-end">
          <p>© 2026 <a href="https://dawidolko.pl" rel="author">Dawid Olko</a>. {t.rights}</p>
          <ul>
            <li><a href={editorPath(locale)}>{t.open}</a></li>
            <li><a href={browsersPath(locale)}>{t.browsers}</a></li>
            <li><a href={creditsPath(locale)}>{SITE_COPY[locale].live.sources}</a></li>
            <li><a href="https://github.com/dawidolko/ReelCut-Platform">{t.code}</a></li>
            <li><a href={altPath} hrefLang={t.other.code} lang={t.other.code}>{t.other.label}</a></li>
          </ul>
        </div>
      </div>
      <p className="foot-big" aria-hidden="true">Reel<i />Cut</p>
    </footer>
  );
}
