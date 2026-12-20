// Sends the simulated database to the development API. It opens that database itself: there is no
// way to hand it the readings of the band. Sending those needs its own decision.

import { apiErrorSchema, devSessionSchema } from '@fit-tracker/contracts';
import {
  queueBatches,
  requeue,
  retryNow,
  sendBatches,
  SIMULATOR_SOURCE,
  type SyncSummary,
} from '@fit-tracker/storage';

import { localDeviceId, openLocalDatabase } from './localDatabase';
import { nativeHashes, nativeRandomBytes } from './modules/huawei-ble';

/** The phone's own loopback: `adb reverse tcp:3000 tcp:3000` takes it to the Mac over USB. */
const API_URL = 'http://127.0.0.1:3000';
const TIMEOUT_MS = 30_000;

async function post(path: string, body: string, token?: string) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(API_URL + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body,
      signal: abort.signal,
    });
    const retryAfter = Number(response.headers.get('retry-after'));
    return {
      status: response.status,
      body: (await response.json().catch(() => undefined)) as unknown,
      ...(retryAfter > 0 ? { retryAfterMs: retryAfter * 1000 } : {}),
    };
  } finally {
    clearTimeout(timer);
  }
}

const explain = ({ status, body }: { status: number; body?: unknown }) =>
  `La API respondió ${status}${apiErrorSchema.safeParse(body).data ? ` (${apiErrorSchema.parse(body).code})` : ''}`;

export async function syncSimulated(address: string): Promise<SyncSummary> {
  const db = await openLocalDatabase('simulator.db');
  const [foreign] = await db.all(
    `SELECT 1 FROM minute_metrics WHERE source <> ?1 UNION ALL SELECT 1 FROM sleep_sessions WHERE source <> ?1 LIMIT 1`,
    [SIMULATOR_SOURCE],
  );
  if (foreign) throw new Error('La base simulada tiene datos de otra fuente: no se envió nada');

  const deps = { sha256: (data: Uint8Array) => nativeHashes.sha256(data), randomBytes: nativeRandomBytes };
  const deviceId = await localDeviceId(db, address);
  // Queued before touching the network: what was pending survives being offline.
  await queueBatches(db, deviceId, deps);

  const session = await post('/v1/auth/dev/login', JSON.stringify({ user: 'alice' })).catch(() => {
    throw new Error('Sin conexión con la API: los datos quedan en el teléfono');
  });
  const token = devSessionSchema.safeParse(session.body).data?.accessToken;
  if (!token) throw new Error(explain(session));
  const device = await post(
    '/v1/devices',
    JSON.stringify({ id: deviceId, manufacturer: 'Synthetic', model: 'Simulador del teléfono' }),
    token,
  );
  if (device.status !== 200) throw new Error(explain(device));

  // The person asked for it now: new session, device registered, no need to wait for the backoff.
  await requeue(db, 'http_401');
  await requeue(db, 'device_not_registered');
  await retryNow(db);
  return sendBatches(db, (payload) => post('/v1/sync/batches', payload, token), deps);
}
