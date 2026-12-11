export type Theme = 'light' | 'dark';

/**
 * Sets data-theme on <html>: the User's saved choice, else the system setting.
 * Its source also runs as an inline <head> script before first paint, so it must not
 * reference anything outside itself (hence the literal 'theme' storage key).
 */
export function applyTheme() {
  try {
    let theme = localStorage.getItem('theme');
    if (theme !== 'light' && theme !== 'dark') {
      theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
  } catch {
    // Storage blocked: the page stays in day mode.
  }
}

export const themeScript = `(${applyTheme.toString()})()`;

/** Switches between day and night and remembers the choice. */
export function toggleTheme() {
  const next: Theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
}
