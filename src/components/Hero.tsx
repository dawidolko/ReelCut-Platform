/* The first screen of every page: a light field and a black one, parted by the cut of the logo, with the heading set across both. */
import type { ReactNode } from 'react';
import { home } from '@/content/routes';
import { SITE_COPY } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';

type Props = { locale: Locale; title: string; lead: string; cta?: ReactNode; crumb?: string; kind?: 'film' | 'side'; children?: ReactNode };

export function Hero({ locale, title, lead, cta, crumb, kind, children }: Props) {
  return (
    <section className={`hero${kind ? ` hero-${kind}` : ''}`}>
      <div className="wrap hero-in">
        {crumb && <nav aria-label={locale === 'pl' ? 'Jesteś tutaj' : 'You are here'} className="crumbs"><a href={home(locale)}>{SITE_COPY[locale].chrome.home}</a><Icon name="right" size={14} /><span aria-current="page">{crumb}</span></nav>}
        <h1>{title}</h1>
        <div className="hero-b"><p className="lead">{lead}</p>{cta && <div className="cta">{cta}</div>}</div>
        {children && <div className="hero-f">{children}</div>}
      </div>
    </section>
  );
}
