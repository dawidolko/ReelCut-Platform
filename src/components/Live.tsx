'use client';

/*
 * The editor inside the home page. The still picture is what the page paints; the real editor replaces it in the same place,
 * on a computer once the page has settled, on a phone or a slow line only after a press.
 */
import { useEffect, useRef, useState, type ComponentType } from 'react';
import type { SiteCopy } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';

export function Live({ locale, alt, t }: { locale: Locale; alt: string; t: SiteCopy['live'] }) {
  const box = useRef<HTMLDivElement>(null);
  const [Demo, setDemo] = useState<ComponentType<{ locale: Locale; onReady: () => void }> | null>(null);
  const [state, setState] = useState<'still' | 'loading' | 'on' | 'failed'>('still');
  const start = () => {
    setState('loading');
    import('@/editor/Demo').then((m) => setDemo(() => m.Demo), () => setState('failed'));
  };
  useEffect(() => {
    const { connection } = navigator as { connection?: { saveData?: boolean; effectiveType?: string } };
    if (!matchMedia('(min-width: 1024px) and (pointer: fine)').matches || connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? '')) return;
    let id = 0;
    const wait = () => (id = window.setTimeout(() => (window.requestIdleCallback ?? window.setTimeout)(start), 1500));
    if (document.readyState === 'complete') wait();
    else addEventListener('load', wait, { once: true });
    return () => {
      clearTimeout(id);
      removeEventListener('load', wait);
    };
  }, []);
  return (
    <>
      <div ref={box} className="live" data-state={state}>
        {Demo && <Demo locale={locale} onReady={() => setState('on')} />}
        {state !== 'on' && (
          <>
            {/* One for each theme. The hidden one is lazy, so a light page never loads the dark picture. */}
            <picture className="in-light">
              <source media="(max-width: 700px)" srcSet={`/shots/home-${locale}-m.webp`} />
              <img src={`/shots/home-${locale}.webp`} alt={alt} width="1240" height="720" fetchPriority="high" />
            </picture>
            <picture className="in-dark">
              <source media="(max-width: 700px)" srcSet={`/shots/home-${locale}-dark-m.webp`} />
              <img src={`/shots/home-${locale}-dark.webp`} alt={alt} width="1240" height="720" loading="lazy" />
            </picture>
          </>
        )}
        {state === 'still' && <button type="button" className="b b-44 live-b" onClick={start}><Icon name="play" />{t.start}</button>}
        {state === 'loading' && <p className="live-b live-n" role="status"><i className="spin" />{t.loading}</p>}
        {state === 'failed' && <p className="live-b live-n" role="status">{t.failed}</p>}
      </div>
      <p className="live-t">{t.lead} <a href={`${locale === 'pl' ? '/pl/edytor/' : '/editor/'}?sample=1&tool=transcript`}>{t.open}</a></p>
    </>
  );
}
