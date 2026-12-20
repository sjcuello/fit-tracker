// Periodic reading and sending with the app closed (change background-sync); the send waits for the next upload
// (change batched-upload). Android runs it with WorkManager only with network and enough battery: a run that does
// not happen is caught up by the next one, or by "Actualizar". Off until the person turns it on.

import { backgroundRun, syncOwner, type BackgroundRun } from '@fit-tracker/storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { storedSession } from './api';
import { hasPermissions, readPairedBand } from './band';
import { openLocalDatabase } from './localDatabase';
import { log } from './log';
import { batched, DAY_KINDS, describeSync, nextUpload, syncDay } from './syncDay';

const TASK = 'band-background-sync';
const LAST_RUN_KEY = 'background.lastRun';
// ponytail: fixed at Android's minimum for the 24 h battery test; a setting if that shows a cost.
export const INTERVAL_MINUTES = 15;

const bandDatabase = () => openLocalDatabase(DAY_KINDS.band.database);

/** Sends only what "Actualizar" would send without asking: the first send is confirmed on screen. */
async function cannotSend(): Promise<string | undefined> {
  const session = await storedSession();
  if (!session) return 'falta entrar con tu cuenta';
  if (session.synthetic) return 'la cuenta es un usuario inventado';
  if (!(await syncOwner(await bandDatabase()))) return 'el primer envío se confirma desde la app';
  return undefined;
}

// Must be defined when the bundle loads: Android may start the JavaScript just to run it.
TaskManager.defineTask(TASK, async () => {
  const run = await backgroundRun({
    hasPermission: hasPermissions,
    read: () => readPairedBand(false),
    cannotSend,
    send: async () => {
      const next = await nextUpload('band');
      return next ? batched(next) : describeSync(await syncDay('band', (await storedSession())!));
    },
  });
  log(`Segundo plano: ${run.detail}`);
  await saveLastRun(run).catch(() => undefined);
  return run.ok ? BackgroundTask.BackgroundTaskResult.Success : BackgroundTask.BackgroundTaskResult.Failed;
});

async function saveLastRun(run: BackgroundRun): Promise<void> {
  await (await bandDatabase()).run(
    'INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [LAST_RUN_KEY, JSON.stringify(run)],
  );
}

export async function lastRun(): Promise<BackgroundRun | undefined> {
  const [row] = await (await bandDatabase()).all<{ value: string }>('SELECT value FROM local_settings WHERE key = ?', [LAST_RUN_KEY]);
  return row && (JSON.parse(row.value) as BackgroundRun);
}

export const isOn = () => TaskManager.isTaskRegisteredAsync(TASK);

/** Restricted means the system will not run it (for example, background data off for the app). */
export const isAvailable = async () => (await BackgroundTask.getStatusAsync()) === BackgroundTask.BackgroundTaskStatus.Available;

export async function setOn(on: boolean): Promise<void> {
  if (on) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: INTERVAL_MINUTES });
  else await BackgroundTask.unregisterTaskAsync(TASK);
}
