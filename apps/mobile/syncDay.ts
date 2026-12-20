// Sends one of the two local databases to the API of the Mac, only when the person asks. The rules
// of what may leave the phone, and for which account, are in syncDevice.

import {
  HUAWEI_SOURCE,
  SIMULATOR_SOURCE,
  syncDevice,
  SyncStoppedError,
  UPLOAD_EVERY_MS,
  uploadDue,
  type SqlDatabase,
  type SyncSummary,
} from '@fit-tracker/storage';

import { authorizedPost, explain, type Session } from './api';
import { openLocalDatabase } from './localDatabase';
import { nativeHashes, nativeRandomBytes } from './modules/huawei-ble';

export const DAY_KINDS = {
  band: { database: 'fit-tracker.db', source: HUAWEI_SOURCE, manufacturer: 'Huawei', model: 'Band 10' },
  simulated: { database: 'simulator.db', source: SIMULATOR_SOURCE, manufacturer: 'Synthetic', model: 'Simulador del teléfono' },
} as const;
export type DayKind = keyof typeof DAY_KINDS;

const STOPPED = {
  offline: 'Sin conexión con la API: los datos quedan en el teléfono',
  session: 'La sesión venció. Volvé a entrar: los datos quedan en el teléfono',
  other_account: 'Estos datos son de otra cuenta: no se envió nada',
  synthetic_account: 'Alice es un usuario inventado: entrá con tu cuenta para enviar tus datos',
  mixed_sources: 'La base tiene datos de otra fuente: no se envió nada',
};

// ponytail: one band per phone; choose by address when there is a second one.
export async function storedDevice(db: SqlDatabase): Promise<{ id: string; address: string } | undefined> {
  const [device] = await db.all<{ id: string; address: string }>('SELECT id, address FROM local_devices LIMIT 1');
  return device;
}

export async function syncDay(kind: DayKind, session: Session): Promise<SyncSummary> {
  const { database, source, manufacturer, model } = DAY_KINDS[kind];
  const db = await openLocalDatabase(database);
  const id = (await storedDevice(db))?.id;
  if (!id) throw new Error('Todavía no hay datos para enviar');
  const deps = { sha256: (data: Uint8Array) => nativeHashes.sha256(data), randomBytes: nativeRandomBytes };
  const account = { id: session.userId, synthetic: session.synthetic };
  const summary = await syncDevice(db, { id, manufacturer, model }, source, account, authorizedPost(session), deps).catch((error: unknown) => {
    if (!(error instanceof SyncStoppedError)) throw error;
    throw new Error(error.reason === 'rejected' ? explain(error.response!) : STOPPED[error.reason]);
  });
  await db.run(
    'INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [LAST_SENT_KEY, String(Date.now())],
  );
  return summary;
}

const LAST_SENT_KEY = 'sync.lastSentAt';

/** When the next automatic send may go, or undefined when it is due now. Manual sends never wait. */
export async function nextUpload(kind: DayKind): Promise<number | undefined> {
  const db = await openLocalDatabase(DAY_KINDS[kind].database);
  const [row] = await db.all<{ value: string }>('SELECT value FROM local_settings WHERE key = ?', [LAST_SENT_KEY]);
  const last = row ? Number(row.value) : undefined;
  return uploadDue(last) ? undefined : last! + UPLOAD_EVERY_MS;
}

/** The line for the live log when an automatic send waits for the next upload. */
export const batched = (at: number) => `Envío: se agrupa, el próximo a las ${time(at)}`;

export const time = (at: number) => {
  const date = new Date(at);
  return [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
};

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function describeSync(r: SyncSummary): string {
  const parts = [
    [r.acked, 'lote confirmado', 'lotes confirmados'],
    [r.retryLater, 'lote para reintentar', 'lotes para reintentar'],
    [r.blocked, 'lote bloqueado', 'lotes bloqueados'],
    [r.deadLetter, 'lote rechazado', 'lotes rechazados'],
  ] as const;
  const sent = parts.filter(([count]) => count).map(([count, one, many]) => plural(count, one, many));
  return `Envío: ${sent.join(', ') || 'no había nada para enviar'}`;
}
