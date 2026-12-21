import type { SqlDatabase } from './database.ts';
import {
  queueBatches,
  requeue,
  retryNow,
  sendBatches,
  type OutboxDeps,
  type SendResult,
  type SyncSummary,
} from './outbox.ts';
import {
  claimSyncOwner,
  SIMULATOR_SOURCE,
  syncOwner,
  type Source,
} from './repositories.ts';

/** Nothing was sent: the data is still on the phone, for its own account. */
export class SyncStoppedError extends Error {
  public readonly reason:
    | 'offline'
    | 'session'
    | 'other_account'
    | 'synthetic_account'
    | 'mixed_sources'
    | 'rejected';
  public readonly response: SendResult | undefined;
  public constructor(
    reason: SyncStoppedError['reason'],
    response?: SendResult,
  ) {
    super(`Sync stopped: ${reason}`);
    this.reason = reason;
    this.response = response;
  }
}

/**
 * Sends what one device has pending, when the person asks for it. `source` is the only one this
 * database may hold, and a synthetic account only takes simulated data. The order matters: the
 * account owns this data only after the server accepted the device as its own.
 */
export async function syncDevice(
  db: SqlDatabase,
  device: { id: string; manufacturer: string; model: string },
  source: Source,
  account: { id: string; synthetic: boolean },
  post: (path: string, body: string) => Promise<SendResult>,
  deps: OutboxDeps,
): Promise<SyncSummary> {
  if (account.synthetic && source !== SIMULATOR_SOURCE)
    throw new SyncStoppedError('synthetic_account');
  const foreign = await db.all(
    `SELECT 1 FROM minute_metrics WHERE source <> ?1
     UNION ALL SELECT 1 FROM sleep_sessions WHERE source <> ?1
     UNION ALL SELECT 1 FROM workouts WHERE source <> ?1 LIMIT 1`,
    [source],
  );
  if (foreign.length > 0) throw new SyncStoppedError('mixed_sources');

  // Before touching the network: what was pending survives being offline.
  await queueBatches(db, device.id, deps);

  const owner = await syncOwner(db);
  if (owner && owner !== account.id)
    throw new SyncStoppedError('other_account');
  const registered = await post('/v1/devices', JSON.stringify(device)).catch(
    () => {
      throw new SyncStoppedError('offline');
    },
  );
  if (registered.status === 401)
    throw new SyncStoppedError('session', registered);
  if (registered.status === 409)
    throw new SyncStoppedError('other_account', registered);
  if (registered.status !== 200)
    throw new SyncStoppedError('rejected', registered);
  await claimSyncOwner(db, account.id);

  // New session, device registered, and asked for now: no need to wait for the backoff.
  await requeue(db, 'http_401');
  await requeue(db, 'device_not_registered');
  await retryNow(db);
  return sendBatches(db, body => post('/v1/sync/batches', body), deps);
}
