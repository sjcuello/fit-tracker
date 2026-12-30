// The copy to Health Connect after each band reading (change health-connect-workouts): off until the person turns it
// on, isolated from the reading, and one run at a time.

import { errorText, exportToHealth, resetHealthExport, type HealthType } from '@fit-tracker/storage';

import { openLocalDatabase } from './localDatabase';
import { log } from './log';
import { HealthConnect } from './modules/health-connect';
import { readSetting, writeSetting } from './weather';

const ENABLED_KEY = 'health.enabled';
const LAST_KEY = 'health.last';
/** What is written up to iteration 3: workouts, the day's activity, its heart rate and SpO2. */
export const HEALTH_TYPES: readonly HealthType[] = ['exercise', 'heart_rate', 'oxygen_saturation', 'steps', 'active_calories', 'distance', 'sleep'];

/** The last run, for the screen's status line. */
export interface HealthRun {
  /** Epoch milliseconds. */
  at: number;
  written: number;
  rejected: number;
  /** Records still to send: the history continues on the next reading. */
  remaining: number;
  /** The whole run failed; the raw error is in Diagnóstico. */
  failed: boolean;
}

export const healthEnabled = async () => (await readSetting<boolean>(ENABLED_KEY)) === true;
export const setHealthEnabled = (on: boolean) => writeSetting(ENABLED_KEY, on);
export const lastHealthRun = () => readSetting<HealthRun>(LAST_KEY);

// ponytail: in memory, one JS process; a second process (another headless task) could run alongside.
let running = false;

/** Never throws: a failure is logged and kept for the screen, the band reading is not affected. */
export async function exportHealth(deviceId: string): Promise<HealthRun | undefined> {
  if (running || !(await healthEnabled()) || HealthConnect.availability() !== 'available') return undefined;
  running = true;
  try {
    const granted = await HealthConnect.grantedTypes();
    const result = await exportToHealth(await openLocalDatabase(), deviceId, HealthConnect, granted);
    for (const { id, reason } of result.rejected) log(`Health Connect rechazó ${id}: ${reason}`, { error: true });
    if (result.failure) log(`Health Connect: envío cortado (${errorText(result.failure)}), sigue en la próxima lectura`, { error: true });
    const run = { at: Date.now(), written: result.written, rejected: result.rejected.length, remaining: result.remaining, failed: !!result.failure };
    // A run with nothing new keeps the last one that wrote, for the status line; never a stale failure.
    const last = await lastHealthRun();
    if (!run.written && !run.rejected && !run.failed && last && !last.failed) return last;
    log(`Health Connect: ${run.written} registros escritos, ${run.rejected} rechazados`);
    await writeSetting(LAST_KEY, run);
    return run;
  } catch (failure) {
    log(`Health Connect sin escribir: ${errorText(failure)}`, { error: true });
    const run = { at: Date.now(), written: 0, rejected: 0, remaining: 0, failed: true };
    await writeSetting(LAST_KEY, run).catch(() => undefined);
    return run;
  } finally {
    running = false;
  }
}

/** Deletes what this app wrote, turns the copy off and sets the progress back to zero. Phone and server data stay. */
export async function removeFromHealth(): Promise<void> {
  // Off first, so a reading that starts meanwhile does not write again after the delete.
  await setHealthEnabled(false);
  const granted = await HealthConnect.grantedTypes();
  await HealthConnect.removeOurs(granted);
  await resetHealthExport(await openLocalDatabase());
  await writeSetting(LAST_KEY, null);
  log(`Health Connect: quitado lo escrito por esta app (${granted.join(', ') || 'sin permisos'})`);
}
