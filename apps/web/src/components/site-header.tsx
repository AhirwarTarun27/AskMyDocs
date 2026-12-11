import Link from 'next/link';
import type { ReactNode } from 'react';
import { ThemeToggle } from './theme-toggle';

/** The bar atop every page: the app's name, linking home, then the day/night switch and any extra actions. */
export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="flex items-center justify-between border-b border-rule px-6 py-4">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        AskMyDocs
      </Link>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        {children}
      </div>
    </header>
  );
}
