// Sends the simulated database to the development API. It opens that database itself: there is no
// way to hand it the readings of the band. Sending those needs its own decision.

import { SIMULATOR_SOURCE, syncDevice, SyncStoppedError, type SyncSummary } from '@fit-tracker/storage';

import { authorizedPost, explain, type Session } from './api';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { nativeHashes, nativeRandomBytes } from './modules/huawei-ble';

const STOPPED = {
  offline: 'Sin conexión con la API: los datos quedan en el teléfono',
  session: 'La sesión venció. Volvé a entrar: los datos quedan en el teléfono',
  other_account: 'Estos datos son de otra cuenta: no se envió nada',
};

export async function syncSimulated(address: string, session: Session): Promise<SyncSummary> {
  const db = await openLocalDatabase('simulator.db');
  const [foreign] = await db.all(
    `SELECT 1 FROM minute_metrics WHERE source <> ?1 UNION ALL SELECT 1 FROM sleep_sessions WHERE source <> ?1 LIMIT 1`,
    [SIMULATOR_SOURCE],
  );
  if (foreign) throw new Error('La base simulada tiene datos de otra fuente: no se envió nada');

  const device = { id: await localDeviceId(db, address), manufacturer: 'Synthetic', model: 'Simulador del teléfono' };
  const deps = { sha256: (data: Uint8Array) => nativeHashes.sha256(data), randomBytes: nativeRandomBytes };
  return syncDevice(db, device, session.userId, authorizedPost(session), deps).catch((error: unknown) => {
    if (!(error instanceof SyncStoppedError)) throw error;
    throw new Error(error.reason === 'rejected' ? explain(error.response!) : STOPPED[error.reason]);
  });
}
