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
 * The <html> document with fonts and the theme script: shared by the root layout and
 * global-error.tsx, which replaces that layout when it fails.
 */
export function HtmlShell({ children }: { children: ReactNode }) {
  return (
    // The <head> script sets data-theme before first paint; React must accept that attribute.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${publicSans.variable} ${sourceSerif.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-page font-sans text-ink">{children}</body>
    </html>
  );
}
