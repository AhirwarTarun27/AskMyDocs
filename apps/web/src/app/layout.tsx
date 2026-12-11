import type { Metadata } from 'next';
import { HtmlShell, themeHead } from './html-shell';
import './globals.css';

export const metadata: Metadata = {
  title: 'AskMyDocs',
  description: 'Ask questions answered only from your own documents, with checked citations.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return <HtmlShell head={themeHead}>{children}</HtmlShell>;
}
