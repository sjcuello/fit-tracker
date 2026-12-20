// The live log of the whole app, shown in Settings → Diagnóstico. In memory only: never keys, tokens, full MACs
// or health values beyond counts.

import { useEffect, useState } from 'react';

const MAX_LINES = 500;
let lines: string[] = [];
const listeners = new Set<(lines: string[]) => void>();

export function log(line: string): void {
  lines = [...lines.slice(1 - MAX_LINES), `${new Date().toLocaleTimeString()}  ${line}`];
  listeners.forEach((listener) => listener(lines));
}

export function useLog(): string[] {
  const [shown, setShown] = useState(lines);
  useEffect(() => {
    listeners.add(setShown);
    return () => void listeners.delete(setShown);
  }, []);
  return shown;
}
