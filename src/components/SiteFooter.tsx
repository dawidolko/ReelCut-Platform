/* Footer: every job page, the author, the source and the support links. */
import SupportLinks from './support/SupportLinks';
import { SITE_COPY } from '@/content/site';
import { JOBS } from '@/content/jobs';
import { JOB_IDS, editorPath, jobPath } from '@/content/routes';
import type { Locale } from '@/lib/project';

export function SiteFooter({ locale, altPath }: { locale: Locale; altPath: string }) {
  const t = SITE_COPY[locale].chrome;
  const link = 'inline-flex min-h-11 items-center underline-offset-4 hover:text-lamp hover:underline';
  return (
    <footer className="site-footer-clear border-t border-edge bg-panel pt-12 text-text-2">
      <div className="wrap grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="font-display text-2xl font-extrabold text-text">ReelCut</p>
          <p className="mt-1 max-w-xs text-text-3">{t.footerLine}</p>
          <ul className="mt-3 flex flex-wrap gap-x-5">
            <li>
              <a href="https://dawidolko.pl" className={link}>
                {t.author}: Dawid Olko
              </a>
            </li>
            <li>
              <a href="https://github.com/dawidolko/ReelCut-Platform" className={link}>
                {t.code}
              </a>
            </li>
            <li>
              <a href={altPath} hrefLang={t.other.code} lang={t.other.code} className={link}>
                {t.other.label}
              </a>
            </li>
          </ul>
        </div>
        <nav aria-label={t.jobs}>
          <h2 className="font-display text-lg font-bold">{t.jobs}</h2>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 leading-snug md:grid-cols-3">
            <li>
              <a href={editorPath(locale)} className={link}>
                {t.open}
              </a>
            </li>
            {JOB_IDS.map((id) => (
              <li key={id}>
                <a href={jobPath(locale, id)} className={link}>
                  {JOBS[locale][id].name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="site-support wrap mt-8">
        <SupportLinks text={t.support} />
      </div>
      <p className="wrap mt-6 text-sm text-text-4">
        &copy; {new Date().getFullYear()} Dawid Olko. {t.rights}
      </p>
    </footer>
  );
}
