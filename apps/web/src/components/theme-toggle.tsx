'use client';

import { useLayoutEffect } from 'react';
import { applyTheme, toggleTheme } from '@/lib/theme';

/** Day/night switch. Its label comes from CSS, so the server and browser render the same HTML. */
export function ThemeToggle() {
  // In development React's remount clears the attribute the <head> script set; this restores it.
  useLayoutEffect(applyTheme, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="rounded border border-graphite px-3 py-1.5 text-sm hover:bg-surface"
    >
      <span className="dark:hidden">Night mode</span>
      <span className="hidden dark:inline">Day mode</span>
    </button>
  );
}
