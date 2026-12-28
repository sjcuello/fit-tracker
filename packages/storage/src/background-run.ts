// One run of the periodic task on the phone: the same reading and sending as "Actualizar", except that nothing may
// ask the person anything. Pure, so it runs under node --test: the phone parts come as functions.

import { noDataYet, readableError } from './readable-error.ts';

export interface BackgroundSteps {
  /** Checks, never asks: there is no screen to show a dialog on. */
  hasPermission: () => Promise<boolean>;
  read: () => Promise<{ saved: number; sleepError?: string }>;
  /** Why this run must not send, or undefined when it may. */
  cannotSend: () => Promise<string | undefined>;
  /** Sends and describes the result. */
  send: () => Promise<string>;
}

/** What the screen shows of the last run. Counts and reasons only, never health values. */
export interface BackgroundRun {
  at: number;
  ok: boolean;
  detail: string;
}

export async function backgroundRun(steps: BackgroundSteps, at = Date.now()): Promise<BackgroundRun> {
  try {
    if (!(await steps.hasPermission())) return { at, ok: false, detail: 'Falta el permiso de Bluetooth' };
    let read: string;
    try {
      const reading = await steps.read();
      read =
        `Lectura: ${reading.saved} ${reading.saved === 1 ? 'minuto nuevo o corregido' : 'minutos nuevos o corregidos'}` +
        (reading.sleepError
          ? noDataYet(reading.sleepError)
            ? ', todavía no hay sueño registrado en la pulsera'
            : `, sueño sin leer (${readableError(reading.sleepError)})`
          : '');
    } catch (error) {
      // Nothing read is lost: the next run starts again from the last saved stretch.
      return { at, ok: false, detail: `Lectura: ${readableError(error)}` };
    }
    const reason = await steps.cannotSend();
    if (reason) return { at, ok: true, detail: `${read}. No se envió: ${reason}` };
    try {
      return { at, ok: true, detail: `${read}. ${await steps.send()}` };
    } catch (error) {
      return { at, ok: false, detail: `${read}. Envío: ${readableError(error)}` };
    }
  } catch (error) {
    return { at, ok: false, detail: readableError(error) };
  }
}

/** How old the last finished reading must be before opening the app reads the band again. */
export const AUTO_READ_AFTER_MS = 15 * 60_000;

/** Whether opening the app should read the band: never read yet, or the last reading ended long enough ago. */
export const readingDue = (lastReadAt: number | undefined, now = Date.now()): boolean =>
  lastReadAt === undefined || now - lastReadAt >= AUTO_READ_AFTER_MS;

// ponytail: fixed at 4 h so a cloud database that sleeps wakes ~6 times a day per phone (ADR 0013); a setting if one value does not fit both.
/** How long an automatic send waits after the last successful one. Reading the band does not wait. */
export const UPLOAD_EVERY_MS = 4 * 60 * 60_000;

/** Whether an automatic send may go now: never sent, the interval passed, or the clock went backwards. */
export const uploadDue = (lastSentAt: number | undefined, now = Date.now()): boolean =>
  lastSentAt === undefined || now < lastSentAt || now - lastSentAt >= UPLOAD_EVERY_MS;
