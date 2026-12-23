'use client';

/* Adds the shared accessibility panel and support button once the page is live. Earlier they could change the page under React's hands. */
import { useEffect } from 'react';

export function Extras() {
  useEffect(() => {
    if (document.querySelector('script[data-extra]')) return;
    for (const src of ['/a11y/a11y-panel.js', '/support/support-button.js']) {
      const script = document.createElement('script');
      script.src = src;
      script.dataset.extra = '';
      script.dataset.accent = '#c02a21';
      document.head.append(script);
    }
  }, []);
  return null;
}
