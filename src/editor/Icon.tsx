/* The editor's line icons, drawn on a 24 px grid. */
const PATHS: Record<string, string> = {
  media: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4',
  cut: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.5 7.5 20 18M8.5 16.5 20 6',
  silence: 'M3 12h2M7 8v8M11 5v14M15 10v4M19 12h2M4 4l16 16',
  crop: 'M7 2v15h15M2 7h15v15',
  captions: 'M3 5h18v14H3zM7 14h4M14 14h3M7 10h2M12 10h5',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  adjust: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 4v6M10 14v6',
  export: 'M12 16V4M7 9l5-5 5 5M4 17v3h16v-3',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4v16M17 4v16',
  start: 'M6 5v14M19 5 9 12l10 7z',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  undo: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6',
  redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6',
  help: 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.200-1.500 2.400M12 18h.01',
  person: 'M12 5.500h.01M4 8l8 2 8-2M12 10v5M12 15l-3 6M12 15l3 6',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
};

export function Icon({ name, className = 'size-5' }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
