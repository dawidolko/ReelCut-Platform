'use client';

/* A black strip with four facts, the language and the theme, then the product navigation: a wide tools menu on a computer, a full-height sheet on a phone. */
import { useEffect, useRef, useState } from 'react';
import { browsersPath, editorPath, home, JOB_GROUPS, jobPath, type GroupId, type JobId } from '@/content/routes';
import type { SiteCopy } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';
import { Logo } from './Logo';
import { NavSupportMenu } from './support/NavSupport';
import { ThemeToggle } from './ThemeToggle';

const GROUPS = Object.entries(JOB_GROUPS) as [GroupId, readonly JobId[]][];

export function SiteHeader({ locale, altPath, current, names, t, groups }: { locale: Locale; altPath: string; current?: JobId; t: SiteCopy['chrome']; groups: SiteCopy['groups']; names: Record<JobId, { name: string; summary: string }> }) {
  const [tools, setTools] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [moved, setMoved] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const read = () => setMoved(scrollY > 4);
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, []);
  useEffect(() => {
    if (!tools) return;
    const away = (event: Event) => !bar.current?.contains(event.target as Node) && setTools(false);
    const key = (event: KeyboardEvent) => event.key === 'Escape' && (setTools(false), button.current?.focus());
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', key);
    };
  }, [tools]);
  useEffect(() => {
    if (sheet) dialog.current?.showModal();
    else dialog.current?.close();
  }, [sheet]);

  const links = [{ href: `${home(locale)}#phone`, label: t.phone }, { href: browsersPath(locale), label: t.browsers }, { href: `${home(locale)}#privacy`, label: t.privacy }, { href: `${home(locale)}#faq`, label: t.faq }];
  return (
    <header className="top-site">
      <div className="strip dark">
        <div className="wrap strip-in">
          <ul>{t.facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
          <a href={altPath} hrefLang={t.other.code} lang={t.other.code}><Icon name="globe" size={18} />{t.other.label}</a>
          <ThemeToggle toLight={t.toLight} toDark={t.toDark} />
        </div>
      </div>
      <div ref={bar} className={`nav${moved || tools ? ' moved' : ''}`}>
        <div className="wrap nav-in">
          <a href={home(locale)} className="nav-logo" aria-current={altPath === home(t.other.code) ? 'page' : undefined}><Logo /></a>
          <nav aria-label={t.nav} className="nav-links">
            <button ref={button} type="button" aria-expanded={tools} aria-controls="tools-menu" data-current={Boolean(current)} onClick={() => setTools(!tools)}>{t.tools}<Icon name="down" size={14} /></button>
            {links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
          </nav>
          <a href={editorPath(locale)} className="b b-44 b-main"><span className="nav-long">{t.open}</span><span className="nav-short">{t.openShort}</span></a>
          <button type="button" className="b b-icon b-44 b-quiet nav-burger" aria-label={t.menu} aria-haspopup="dialog" onClick={() => setSheet(true)}><Icon name="menu" /></button>
        </div>
        <div id="tools-menu" className="mega" hidden={!tools}>
          <div className="wrap mega-in">
            {GROUPS.map(([group, ids]) => (
              <div key={group}>
                <p className="mega-h">{groups[group]}</p>
                <ul>
                  {ids.map((id) => (
                    <li key={id}>
                      <a href={jobPath(locale, id)} aria-current={current === id ? 'page' : undefined}>
                        <img src={`/shots/${id}-${locale}-s.webp`} alt="" width="96" height="60" loading="lazy" />
                        <span><b>{names[id].name}</b><small>{names[id].summary}</small></span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <dialog ref={dialog} className="navsheet" aria-label={t.menu} onClose={() => setSheet(false)}>
          <div className="navsheet-h"><span className="nav-logo"><Logo /></span><button type="button" className="b b-icon b-44 b-quiet" aria-label={t.close} onClick={() => setSheet(false)}><Icon name="close" /></button></div>
          <nav aria-label={t.menu} onClick={(event) => (event.target as HTMLElement).closest('a') && setSheet(false)}>
            <a href={editorPath(locale)} className="b b-52 b-main wide">{t.open}</a>
            {GROUPS.map(([group, ids]) => (
              <div key={group} className="navsheet-g">
                <p className="mega-h">{groups[group]}</p>
                {ids.map((id) => <a key={id} className="nav-row go" href={jobPath(locale, id)} aria-current={current === id ? 'page' : undefined}>{names[id].name}<Icon name="right" size={16} /></a>)}
              </div>
            ))}
            <div className="navsheet-g">
              {links.map((link) => <a key={link.href} className="nav-row go" href={link.href}>{link.label}<Icon name="right" size={16} /></a>)}
              <a className="nav-row" href={altPath} hrefLang={t.other.code} lang={t.other.code}><Icon name="globe" />{t.other.label}</a>
              <ThemeToggle toLight={t.toLight} toDark={t.toDark} label={t.theme} />
            </div>
            <NavSupportMenu text={t.support} />
          </nav>
        </dialog>
      </div>
    </header>
  );
}
