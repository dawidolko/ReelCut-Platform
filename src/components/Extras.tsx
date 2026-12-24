'use client';

/* Adds the shared accessibility panel and support button once the page has loaded and settled. Earlier they could change the page under React's hands. */
import { useEffect } from 'react';

const add = () => {
  if (document.querySelector('script[data-extra]')) return;
  for (const src of ['/a11y/a11y-panel.js', '/support/support-button.js']) {
    const script = document.createElement('script');
    script.src = src;
    script.dataset.extra = '';
    script.dataset.accent = '#c02a21';
    document.head.append(script);
  }
};

export function Extras() {
  useEffect(() => {
    const settle = () => ('requestIdleCallback' in window ? requestIdleCallback(add, { timeout: 1500 }) : setTimeout(add, 200));
    if (document.readyState === 'complete') settle();
    else window.addEventListener('load', settle, { once: true });
    return () => window.removeEventListener('load', settle);
  }, []);
  return null;
}
