// Colors and theme of the app (ADR 0012). The preference lives in the API; this phone keeps a copy to start
// without the network, and a mark when a change could not be sent yet.

import type { Theme } from '@fit-tracker/contracts';
import { createContext, useContext } from 'react';

import { preferences, type Session } from './api';
import { openLocalDatabase } from './localDatabase';
import { DAY_KINDS } from './syncDay';

// ponytail: the same table as openspec/changes/app-design/design.md and apps/web/src/style.css, kept by hand;
// a shared package when a third client appears.
const light = {
  page: '#f6f6f4',
  surface: '#ffffff',
  surface2: '#efefec',
  text: '#18181a',
  text2: '#5f5f66',
  action: '#2f5bea',
  onAction: '#ffffff',
  steps: '#257de0',
  heart: '#d93a3b',
  sleep: '#6a4ce2',
  error: '#b42324',
  missing: '#ebebe8',
};
const dark: typeof light = {
  page: '#000000',
  surface: '#151517',
  surface2: '#222226',
  text: '#f2f2f3',
  text2: '#a1a1aa',
  action: '#7c9bff',
  onAction: '#000000',
  steps: '#5aa2f0',
  heart: '#f26b6b',
  sleep: '#9b86f2',
  error: '#ff8a80',
  missing: '#2a2a2e',
};
export type Colors = typeof light;

export const colorsFor = (theme: Theme, system: 'light' | 'dark' | null | undefined): Colors =>
  (theme === 'system' ? system : theme) === 'dark' ? dark : light;

export const ThemeContext = createContext<{ colors: Colors; theme: Theme; setTheme: (theme: Theme) => void }>({
  colors: light,
  theme: 'system',
  setTheme: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);

const THEME_KEY = 'ui.theme';
/** Set while a change made on this phone has not reached the API. */
const UNSENT_KEY = 'ui.theme.unsent';
const settings = () => openLocalDatabase(DAY_KINDS.band.database);

async function read(key: string): Promise<string | undefined> {
  const [row] = await (await settings()).all<{ value: string }>('SELECT value FROM local_settings WHERE key = ?', [key]);
  return row?.value;
}
async function write(key: string, value: string | null): Promise<void> {
  const db = await settings();
  if (value === null) await db.run('DELETE FROM local_settings WHERE key = ?', [key]);
  else await db.run('INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value]);
}

const isTheme = (value: string | undefined): value is Theme => value === 'system' || value === 'light' || value === 'dark';

export async function storedTheme(): Promise<Theme> {
  const value = await read(THEME_KEY);
  return isTheme(value) ? value : 'system';
}

/** The API wins, unless this phone has a change it could not send yet: then that one goes up. */
export async function syncTheme(session: Session): Promise<Theme> {
  const local = await storedTheme();
  const { theme } = (await read(UNSENT_KEY)) ? await preferences(session, { theme: local }) : await preferences(session);
  await write(THEME_KEY, theme);
  await write(UNSENT_KEY, null);
  return theme;
}

/** Saved here first: without a connection it is sent on the next sync. */
export async function saveTheme(theme: Theme, session?: Session): Promise<void> {
  await write(THEME_KEY, theme);
  await write(UNSENT_KEY, '1');
  if (session) await syncTheme(session);
}
