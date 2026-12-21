import type { Period } from './period.ts';

/** Development tools appear only in a development build (`vite`), never in a production one. */
export const DEV = import.meta.env?.DEV === true;

export type Section = 'hoy' | 'tendencias' | 'ajustes' | 'desarrollo';
export interface Route {
  section: Section;
  period: Period;
  /** The local date shown; undefined is today. */
  date?: string;
}

const SECTIONS: readonly Section[] = ['hoy', 'tendencias', 'ajustes', 'desarrollo'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** `#hoy/2026-12-20`, `#tendencias/mes/2026-12-20`, `#ajustes`, `#desarrollo`; anything else is today. */
export function readRoute(hash: string, dev = DEV): Route {
  const [first, second, third] = hash.replace(/^#/, '').split('/');
  const section = SECTIONS.find(s => s === first && (s !== 'desarrollo' || dev)) ?? 'hoy';
  const period: Period = section === 'tendencias' && second === 'mes' ? 'month' : 'week';
  const date = section === 'hoy' ? second : section === 'tendencias' ? third : undefined;
  return { section, period, date: date && ISO_DATE.test(date) ? date : undefined };
}

export function routeHash({ section, period, date }: Route): string {
  if (section === 'tendencias')
    return `#tendencias/${period === 'month' ? 'mes' : 'semana'}${date ? `/${date}` : ''}`;
  if (section === 'hoy') return `#hoy${date ? `/${date}` : ''}`;
  return `#${section}`;
}
