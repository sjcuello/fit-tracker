// The live log of the whole app, shown in Settings → Diagnóstico. In memory only: never keys, tokens, full MACs
// or names. Health values only in Diagnóstico lines, to compare with the band's screen.

import { useEffect, useState } from 'react';

export interface LogEntry {
  time: string;
  text: string;
  error?: boolean;
  /** Folded lines under the entry (e.g. the band's capability list). */
  detail?: string[];
}

export interface LogGroup {
  id: number;
  title: string;
  time: string;
  entries: LogEntry[];
}

const MAX_GROUPS = 50;
const MAX_ENTRIES = 200;
let groups: LogGroup[] = [];
let open: LogGroup | undefined;
let nextId = 1;
const listeners = new Set<(groups: LogGroup[]) => void>();

const now = () => new Date().toLocaleTimeString();
const publish = () => listeners.forEach((listener) => listener(groups));

function push(group: LogGroup): void {
  groups = [...groups.slice(1 - MAX_GROUPS), group];
}

/** Starts an operation: the lines that follow go under its title until endLogGroup(). */
export function logGroup(title: string): void {
  open = { id: nextId++, title, time: now(), entries: [] };
  push(open);
  publish();
}

export function endLogGroup(): void {
  open = undefined;
}

/** A line outside an operation (background run, "Actualizar") goes to a "General" group. */
export function log(text: string, options: Omit<LogEntry, 'text' | 'time'> = {}): void {
  let group = open ?? groups.at(-1);
  if (!group || (!open && group.title !== 'General')) {
    group = { id: nextId++, title: 'General', time: now(), entries: [] };
    push(group);
  }
  const entry = { time: now(), text, ...options };
  // A new array so React sees the change.
  const updated = { ...group, entries: [...group.entries.slice(1 - MAX_ENTRIES), entry] };
  if (open === group) open = updated;
  groups = groups.map((g) => (g.id === updated.id ? updated : g));
  publish();
}

export function clearLog(): void {
  groups = [];
  open = undefined;
  publish();
}

export function useLog(): LogGroup[] {
  const [shown, setShown] = useState(groups);
  useEffect(() => {
    listeners.add(setShown);
    return () => void listeners.delete(setShown);
  }, []);
  return shown;
}
