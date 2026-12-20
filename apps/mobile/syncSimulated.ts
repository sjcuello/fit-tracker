// Sends the simulated database to the development API. It opens that database itself: there is no
// way to hand it the readings of the band. Sending those needs its own decision.

import {
  claimSyncOwner,
  queueBatches,
  requeue,
  retryNow,
  sendBatches,
  SIMULATOR_SOURCE,
  syncOwner,
  type SyncSummary,
} from '@fit-tracker/storage';

import { authorizedPost, explain, type Session } from './api';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { nativeHashes, nativeRandomBytes } from './modules/huawei-ble';

export async function syncSimulated(address: string, session: Session): Promise<SyncSummary> {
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

  const otherAccount = 'Estos datos son de otra cuenta: no se envió nada';
  const owner = await syncOwner(db);
  if (owner && owner !== session.userId) throw new Error(otherAccount);
  const post = authorizedPost(session);
  const device = await post(
    '/v1/devices',
    JSON.stringify({ id: deviceId, manufacturer: 'Synthetic', model: 'Simulador del teléfono' }),
  ).catch(() => {
    throw new Error('Sin conexión con la API: los datos quedan en el teléfono');
  });
  if (device.status === 401) throw new Error('La sesión venció. Volvé a entrar: los datos quedan en el teléfono');
  if (device.status === 409) throw new Error(otherAccount);
  if (device.status !== 200) throw new Error(explain(device));
  await claimSyncOwner(db, session.userId);

  // The person asked for it now: new session, device registered, no need to wait for the backoff.
  await requeue(db, 'http_401');
  await requeue(db, 'device_not_registered');
  await retryNow(db);
  return sendBatches(db, (payload) => post('/v1/sync/batches', payload), deps);
}
