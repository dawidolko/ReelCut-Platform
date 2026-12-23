'use client';

/* The one-row header of the content pages, with a sheet menu on narrow screens. */
import { useEffect, useState } from 'react';
import NavSupport, { NavSupportMenu } from './support/NavSupport';
import { ThemeToggle } from './ThemeToggle';
import { Logo } from './Logo';
import { SITE_COPY } from '@/content/site';
import { editorPath, home } from '@/content/routes';
import type { Locale } from '@/lib/project';

export function SiteHeader({ locale, altPath }: { locale: Locale; altPath: string }) {
  const [open, setOpen] = useState(false);
  const t = SITE_COPY[locale].chrome;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const links = [
    { href: `${home(locale)}#tools`, label: t.tools },
    { href: `${home(locale)}#privacy`, label: t.how },
    { href: `${home(locale)}#faq`, label: t.faq },
  ];
  const link = 'inline-flex min-h-11 items-center rounded-md px-3 font-semibold text-text-2 hover:bg-panel-2 hover:text-text';

  return (
    <header className="sticky top-0 z-50 border-b border-edge bg-base/95">
      <div className="wrap flex h-16 items-center gap-2">
        <a href={home(locale)} className="mr-auto flex min-h-11 items-center gap-2">
          <Logo />
          <span className="font-display text-xl font-extrabold text-text" style={{ fontStretch: '86%' }}>
            ReelCut
          </span>
        </a>
        <nav aria-label={t.nav} className="hidden items-center text-[0.95rem] lg:flex">
          {links.map((item) => (
            <a key={item.href} href={item.href} className={link}>
              {item.label}
            </a>
          ))}
          <div className="mx-2">
            <NavSupport text={t.support} />
          </div>
          <a href={altPath} hrefLang={t.other.code} lang={t.other.code} className={link}>
            {t.other.label}
          </a>
        </nav>
        <ThemeToggle toLight={t.toLight} toDark={t.toDark} />
        <a href={editorPath(locale)} className="btn btn-lamp whitespace-nowrap max-[379px]:hidden max-[430px]:!px-3 max-[430px]:!text-sm">
          {t.open}
        </a>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="site-menu" className="btn w-11 !px-0 lg:hidden">
          <span className="sr-only">{t.menu}</span>
          <svg viewBox="0 0 20 20" className="size-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" aria-hidden="true">
            <path d={open ? 'M5 5l10 10M15 5 5 15' : 'M3 5h14M3 10h14M3 15h14'} />
          </svg>
        </button>
      </div>
      {open && (
        <nav id="site-menu" aria-label={t.nav} className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-edge bg-base lg:hidden">
          <ul className="wrap py-2">
            <li>
              <a href={editorPath(locale)} className={`${link} w-full`}>
                {t.open}
              </a>
            </li>
            {links.map((item) => (
              <li key={item.href}>
                <a href={item.href} onClick={() => setOpen(false)} className={`${link} w-full`}>
                  {item.label}
                </a>
              </li>
            ))}
            <li>
              <a href={altPath} hrefLang={t.other.code} lang={t.other.code} className={`${link} w-full`}>
                {t.other.label}
              </a>
            </li>
          </ul>
          <div className="wrap pb-3">
            <NavSupportMenu text={t.support} />
          </div>
        </nav>
      )}
    </header>
  );
}
