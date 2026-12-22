'use client';

/* The light and dark switch. Dark is the default: footage is judged against dark surroundings. */
import { useEffect, useState } from 'react';

export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('reelcut:theme')||'dark';document.documentElement.setAttribute('data-theme',t);}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export function ThemeToggle({ toLight, toDark, className = '' }: { toLight: string; toDark: string; className?: string }) {
  const [dark, setDark] = useState(true);

  useEffect(() => setDark(document.documentElement.getAttribute('data-theme') !== 'light'), []);

  function toggle() {
    const next = dark ? 'light' : 'dark';
    setDark(!dark);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('reelcut:theme', next);
    } catch {
      /* Private mode: the choice will not survive a reload. */
    }
  }

  const label = dark ? toLight : toDark;
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className={`btn w-11 !px-0 ${className}`}>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
        {dark ? (
          <>
            <circle cx="10" cy="10" r="4" />
            <path d="M10 1.5v2M10 16.5v2M18.5 10h-2M3.5 10h-2M16 4l-1.4 1.4M5.4 14.6 4 16M16 16l-1.4-1.4M5.4 5.4 4 4" />
          </>
        ) : (
          <path d="M17 11.5A7 7 0 0 1 8.5 3 7 7 0 1 0 17 11.5Z" />
        )}
      </svg>
    </button>
  );
}
