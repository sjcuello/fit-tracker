// One run of the periodic task on the phone: the same reading and sending as "Actualizar", except that nothing may
// ask the person anything. Pure, so it runs under node --test: the phone parts come as functions.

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

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function backgroundRun(steps: BackgroundSteps, at = Date.now()): Promise<BackgroundRun> {
  try {
    if (!(await steps.hasPermission())) return { at, ok: false, detail: 'Falta el permiso de Bluetooth' };
    let read: string;
    try {
      const reading = await steps.read();
      read =
        `Lectura: ${reading.saved} ${reading.saved === 1 ? 'minuto nuevo o corregido' : 'minutos nuevos o corregidos'}` +
        (reading.sleepError ? `, sueño sin leer (${reading.sleepError})` : '');
    } catch (error) {
      // Nothing read is lost: the next run starts again from the last saved stretch.
      return { at, ok: false, detail: `Lectura: ${message(error)}` };
    }
    const reason = await steps.cannotSend();
    if (reason) return { at, ok: true, detail: `${read}. No se envió: ${reason}` };
    try {
      return { at, ok: true, detail: `${read}. ${await steps.send()}` };
    } catch (error) {
      return { at, ok: false, detail: `${read}. Envío: ${message(error)}` };
    }
  } catch (error) {
    return { at, ok: false, detail: message(error) };
  }
}
