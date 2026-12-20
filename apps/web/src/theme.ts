import { THEMES, type Theme } from '@fit-tracker/contracts';

// The same key and values as the script of index.html that paints the first frame.
const KEY = 'theme';

/** What a stored value means: anything unknown, or nothing, is the system theme. */
export const parseTheme = (value: string | null): Theme =>
  THEMES.find(theme => theme === value) ?? 'system';

export function localTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(KEY));
  } catch {
    return 'system';
  }
}

/** Applies it at once and keeps the local copy; `system` leaves it to prefers-color-scheme. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset['theme'];
  else root.dataset['theme'] = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage blocked: the choice still holds for this page.
  }
}
