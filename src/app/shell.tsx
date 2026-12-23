/* The document shared by both language roots: theme, fonts, the shared panel scripts and site-wide metadata. */
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { CONTENT_SECURITY_POLICY } from './csp';
import { THEME_INIT_SCRIPT } from '@/components/ThemeToggle';
import type { Locale } from '@/lib/project';
import { SITE } from '@/content/routes';

export const baseMetadata: Metadata = {
  metadataBase: new URL(SITE),
  authors: [{ name: 'Dawid Olko', url: 'https://dawidolko.pl' }],
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }] },
  robots: { index: true, follow: true },
  referrer: 'strict-origin-when-cross-origin',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#1b1d21' }] };

export function Shell({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  const preload = ['schibsted-latin', ...(lang === 'pl' ? ['schibsted-latin-ext'] : [])];
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
        {preload.map((font) => (
          <link key={font} rel="preload" href={`/fonts/${font}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
        <script src="/a11y/a11y-panel.js" data-accent="#c02a21" defer></script>
        <link rel="manifest" href={lang === 'pl' ? '/pl/site.webmanifest' : '/site.webmanifest'} />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script src="/pwa.js" defer></script>
        <script src="/support/support-button.js" defer></script>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
