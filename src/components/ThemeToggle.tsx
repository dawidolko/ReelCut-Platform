'use client';

/* The light and dark switch. Pages follow the system until somebody chooses; the editor starts dark. */
import { useEffect, useState } from 'react';
import { Icon } from '@/ui/Icon';

export const THEME_INIT_SCRIPT = `(function(){var t;try{t=localStorage.getItem('reelcut:theme')}catch(e){}if(t!=='light'&&t!=='dark')t=/^\\/(editor|pl\\/edytor)/.test(location.pathname)||matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t)})();`;

export function ThemeToggle({ toLight, toDark, label }: { toLight: string; toDark: string; label?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === 'dark'), []);
  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    setDark(!dark);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('reelcut:theme', next);
    } catch {
      /* Private mode: the choice will not survive a reload. */
    }
  };
  const name = dark ? toLight : toDark;
  return (
    <button type="button" onClick={toggle} aria-label={label ? undefined : name} title={name} className={label ? 'nav-row' : 'b b-icon b-40 b-quiet'}>
      <Icon name={dark ? 'sun' : 'moon'} />
      {label && name}
    </button>
  );
}
