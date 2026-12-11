import type { Metadata } from 'next';
import { Public_Sans, Source_Serif_4 } from 'next/font/google';
import Link from 'next/link';
import { themeScript } from '@/lib/theme';
import { LogOutButton } from '@/components/log-out-button';
import { ThemeToggle } from '@/components/theme-toggle';
import './globals.css';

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

export const metadata: Metadata = {
  title: 'AskMyDocs',
  description: 'Ask questions answered only from your own documents, with checked citations.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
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
      <body className="flex min-h-full flex-col bg-page font-sans text-ink">
        <header className="flex items-center justify-between border-b border-rule px-6 py-4">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            AskMyDocs
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LogOutButton />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
