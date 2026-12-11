import { Public_Sans, Source_Serif_4 } from 'next/font/google';
import type { ReactNode } from 'react';
import { themeScript } from '@/lib/theme';

// The app's voice (UI and Answers) is Public Sans; text quoted from a Document is Source Serif 4.
const publicSans = Public_Sans({
  variable: '--font-public-sans',
  subsets: ['latin'],
});

// Not preloaded: quotes appear only after an Answer, so the font loads when first used.
const sourceSerif = Source_Serif_4({
  variable: '--font-source-serif',
  subsets: ['latin'],
  preload: false,
});

/**
 * The <html> document with the fonts: shared by the root layout and global-error.tsx,
 * which replaces that layout when it fails.
 */
export function HtmlShell({ head, children }: { head?: ReactNode; children: ReactNode }) {
  return (
    // The theme script sets data-theme before first paint; React must accept that attribute.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${publicSans.variable} ${sourceSerif.variable} h-full antialiased`}
    >
      <head>{head}</head>
      <body className="flex min-h-full flex-col bg-page font-sans text-ink">{children}</body>
    </html>
  );
}

/**
 * Sets data-theme before first paint. Only in the server-rendered root layout: React never
 * runs a <script> it renders in the browser, as global-error.tsx is (ThemeToggle covers that).
 */
export const themeHead = <script dangerouslySetInnerHTML={{ __html: themeScript }} />;
