'use client';

/*
 * The film in the hero. A still frame, the words and a row of frames are in the page from the start; the working film takes
 * their place by itself on a computer once the page has settled, and after a press on a phone or a slow line.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import type { SiteCopy } from '@/content/site';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';

type Film = ComponentType<{ locale: Locale; t: SiteCopy['live']; loud: boolean; onReady: () => void }>;

export function Live({ locale, t, words }: { locale: Locale; t: SiteCopy['live']; words: ReactNode }) {
  const [Demo, setDemo] = useState<Film | null>(null);
  const [state, setState] = useState<'still' | 'loading' | 'on' | 'failed'>('still');
  const [loud, setLoud] = useState(false);
  const start = (sound: boolean) => {
    setLoud(sound);
    setState('loading');
    import('@/editor/Demo').then((m) => setDemo(() => m.Demo), () => setState('failed'));
  };
  useEffect(() => {
    const { connection } = navigator as { connection?: { saveData?: boolean; effectiveType?: string } };
    if (!matchMedia('(min-width: 1024px) and (pointer: fine)').matches || connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? '')) return;
    let id = 0;
    const begin = () => setState((now) => (now === 'still' ? (start(false), 'loading') : now));
    const wait = () => (id = window.setTimeout(() => (window.requestIdleCallback ?? window.setTimeout)(begin), 1200));
    if (document.readyState === 'complete') wait();
    else addEventListener('load', wait, { once: true });
    return () => {
      clearTimeout(id);
      removeEventListener('load', wait);
    };
  }, []);
  const press = () => state === 'still' && start(true);
  return (
    <div className="film dark" data-state={state}>
      {Demo && <Demo locale={locale} t={t} loud={loud} onReady={() => setState('on')} />}
      {state !== 'on' && (
        <div className="film-in film-still">
          <div className="film-pic">
            <img src="/sample/film.webp" srcSet="/sample/film-m.webp 780w, /sample/film.webp 1280w" sizes="(max-width: 1023px) 100vw, 960px" alt={t.picture} width="1280" height="720" fetchPriority="high" onClick={press} />
            {state === 'still' && <button type="button" className="film-big" onClick={press}><Icon name="play" size={26} />{t.start}</button>}
            {state === 'loading' && <p className="film-snd" role="status"><i className="spin" />{t.loading}</p>}
            {state === 'failed' && <p className="film-snd" role="status">{t.failed}</p>}
          </div>
          <section className="film-words" aria-label={t.title}>
            <h2>{t.title}</h2>
            <div className="film-text" lang="en" onClick={press}>{words}</div>
            <div className="film-do"><button type="button" className="b b-44 b-main" disabled={state !== 'still'} onClick={press}><Icon name="split" />{t.cutAll}</button></div>
          </section>
          <div className="film-row">
            <button type="button" className="film-play" aria-label={t.play} disabled={state !== 'still'} onClick={press}><Icon name="play" size={22} /></button>
            <div className="film-strip" aria-hidden="true">{['talk', 'stars', 'talk', 'talk', 'suits', 'talk', 'lift', 'talk'].map((name, i) => <img key={i} src={`/sample/${name}.webp`} alt="" width="512" height="288" loading="lazy" />)}</div>
            <p className="film-t num"><b>0:00</b> / 0:30</p>
          </div>
        </div>
      )}
    </div>
  );
}
