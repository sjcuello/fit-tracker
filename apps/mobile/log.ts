// The live log of the whole app, shown in Settings → Diagnóstico. Also kept in the phone's encrypted database for 3
// days (at most 5000 lines), so a restart does not lose it (change code-health); it never leaves the phone. Never keys,
// tokens, full MACs or names. Health values only in Diagnóstico lines, to compare with the band's screen.

import { appendLog, clearStoredLog, pruneLog, recentLog, type SqlDatabase } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';

import { openLocalDatabase } from './localDatabase';

export interface LogEntry {
  /** Epoch milliseconds. */
  at: number;
  text: string;
  error?: boolean;
  /** Folded lines under the entry (e.g. the band's capability list). */
  detail?: string[];
}

export interface LogGroup {
  id: number;
  title: string;
  at: number;
  entries: LogEntry[];
}

const MAX_GROUPS = 50;
const MAX_ENTRIES = 200;
const PRUNE_EVERY = 200;
/** Group ids of this run start here, above every stored one: what was stored before is what has a lower id. */
const SESSION = Date.now();
let groups: LogGroup[] = [];
let open: LogGroup | undefined;
let nextId = SESSION;
let appended = 0;
const listeners = new Set<(groups: LogGroup[]) => void>();

const publish = () => listeners.forEach((listener) => listener(groups));

/** "16:41:28", or "30/12 16:41:28" when it is not from today. */
export function logTime(at: number, now = Date.now()): string {
  const time = new Date(at).toLocaleTimeString();
  if (new Date(at).toDateString() === new Date(now).toDateString()) return time;
  return `${new Date(at).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' })} ${time}`;
}

/** Logging must never break what it logs: a failed write only loses that line. */
function stored(task: (db: SqlDatabase) => Promise<void>): void {
  openLocalDatabase()
    .then(task)
    .catch((failure: unknown) => console.warn('Log not stored', failure));
}

function push(group: LogGroup): void {
  groups = [...groups.slice(1 - MAX_GROUPS), group];
}

/** Starts an operation: the lines that follow go under its title until endLogGroup(). */
export function logGroup(title: string): void {
  open = { id: nextId++, title, at: Date.now(), entries: [] };
  push(open);
  publish();
}

export function endLogGroup(): void {
  open = undefined;
}

/** A line outside an operation (background run, "Actualizar") goes to a "General" group. */
export function log(text: string, options: Omit<LogEntry, 'text' | 'at'> = {}): void {
  let group = open ?? groups.at(-1);
  // An earlier run's "General" stays closed: its lines are not this run's.
  if (!group || (!open && (group.title !== 'General' || group.id < SESSION))) {
    group = { id: nextId++, title: 'General', at: Date.now(), entries: [] };
    push(group);
  }
  const entry: LogEntry = { at: Date.now(), text, ...options };
  // A new array so React sees the change.
  const updated = { ...group, entries: [...group.entries.slice(1 - MAX_ENTRIES), entry] };
  if (open === group) open = updated;
  groups = groups.map((g) => (g.id === updated.id ? updated : g));
  publish();
  const prune = ++appended % PRUNE_EVERY === 0;
  stored(async (db) => {
    await appendLog(db, { groupId: group.id, groupTitle: group.title, groupAt: group.at, at: entry.at, text, error: entry.error === true, ...(entry.detail && { detail: entry.detail }) });
    if (prune) await pruneLog(db, Date.now());
  });
}

/** Once at app start: what earlier runs stored goes before this run's lines. */
export function loadLog(): void {
  stored(async (db) => {
    await pruneLog(db, Date.now());
    const before: LogGroup[] = [];
    for (const line of await recentLog(db, MAX_GROUPS)) {
      if (line.groupId >= SESSION) continue;
      let group = before.at(-1);
      if (group?.id !== line.groupId) {
        group = { id: line.groupId, title: line.groupTitle, at: line.groupAt, entries: [] };
        before.push(group);
      }
      group.entries.push({ at: line.at, text: line.text, ...(line.error && { error: true }), ...(line.detail && { detail: line.detail }) });
    }
    for (const group of before) group.entries = group.entries.slice(-MAX_ENTRIES);
    groups = [...before, ...groups].slice(-MAX_GROUPS);
    publish();
  });
}

/** "Limpiar" and closing the session: the stored lines go too. */
export function clearLog(): void {
  groups = [];
  open = undefined;
  publish();
  stored(clearStoredLog);
}

export function useLog(): LogGroup[] {
  const [shown, setShown] = useState(groups);
  useEffect(() => {
    listeners.add(setShown);
    return () => void listeners.delete(setShown);
  }, []);
  return shown;
}
