import type { Metadata } from 'next';
import { themeScript } from '@/lib/theme';
import { HtmlShell } from './html-shell';
import './globals.css';

export const metadata: Metadata = {
  title: 'AskMyDocs',
  description: 'Ask questions answered only from your own documents, with checked citations.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  // The theme script runs only here, server-rendered: React never runs a <script> it renders
  // in the browser, as global-error.tsx is (ThemeToggle applies the theme there).
  return (
    <HtmlShell head={<script dangerouslySetInnerHTML={{ __html: themeScript }} />}>
      {children}
    </HtmlShell>
  );
}
