/* The 404 page shared by both languages. */
import type { Metadata } from 'next';
import './globals.css';
import '@/ui/ui.css';
import './site.css';
import { CONTENT_SECURITY_POLICY } from './csp';
import { THEME_INIT_SCRIPT } from '@/components/ThemeToggle';

export const metadata: Metadata = {
  title: 'Page not found | ReelCut',
  description: 'This address does not exist on ReelCut. Go back to the home page or open the Polish version of the site.',
  robots: { index: false, follow: true },
  referrer: 'strict-origin-when-cross-origin',
};

export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script src="/a11y/a11y-panel.js" data-accent="#c02a21" defer></script>
      </head>
      <body>
        <main id="main-content" className="missing">
          <h1>Page not found</h1>
          <p>The address may be mistyped, or the page may have moved.</p>
          <div className="cta">
            <a href="/" className="b b-44 b-main">Go to the home page</a>
            <a href="/pl/" lang="pl" hrefLang="pl" className="b b-44 b-line">Strona główna po polsku</a>
          </div>
        </main>
      </body>
    </html>
  );
}
