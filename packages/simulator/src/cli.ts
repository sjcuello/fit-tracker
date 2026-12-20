// Fills the local API with synthetic data, through the same path as the app: SQLite, outbox, API.
// pnpm simulate alice --days 7 --seed 1 [--no-hrv]

import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';

import {
  migrate,
  queueBatches,
  sendBatches,
  upsertDevice,
} from '@fit-tracker/storage';
import { openNodeDatabase } from '@fit-tracker/storage/node';

import { saveSimulation, simulate } from './simulator.ts';

// Loopback on purpose: synthetic data must never reach another environment (master §3.3).
const API = `http://127.0.0.1:${process.env['PORT'] ?? 3000}`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    days: { type: 'string', default: '7' },
    seed: { type: 'string', default: '1' },
    'no-hrv': { type: 'boolean', default: false },
  },
});
const user = positionals[0];
const days = Number(values.days);
const seed = Number(values.seed);
if (
  (user !== 'alice' && user !== 'bob') ||
  !Number.isInteger(days) ||
  days < 1 ||
  days > 365 ||
  !Number.isInteger(seed)
) {
  console.error(
    'Usage: pnpm simulate <alice|bob> [--days 1-365] [--seed N] [--no-hrv]',
  );
  process.exit(1);
}
const hrv = !values['no-hrv'];

const token = execFileSync('pnpm', ['--silent', 'token:dev', user], {
  encoding: 'utf8',
}).trim();
const post = async (path: string, body: string) => {
  const response = await fetch(API + path, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  return {
    status: response.status,
    body: (await response.json().catch(() => undefined)) as unknown,
  };
};

// One synthetic band per user, seed and firmware: running it again adds only what is new.
const digest = createHash('sha256')
  .update(`${user} ${seed} ${hrv}`)
  .digest('hex');
const deviceId = digest.replace(
  /^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/,
  '$1-$2-4$3-8$4-$5',
);
const model = `Simulator ${seed}${hrv ? '' : ' (no HRV)'}`;

const registered = await post(
  '/v1/devices',
  JSON.stringify({ id: deviceId, manufacturer: 'Synthetic', model }),
).catch(() => undefined);
if (registered?.status !== 200) {
  console.error(
    registered
      ? `The API answered ${registered.status} to the registration`
      : `No API at ${API}: pnpm --filter @fit-tracker/api start`,
  );
  process.exit(1);
}

const until = Math.floor(Date.now() / 1000);
const data = simulate({ seed, until, days, hrv });
const db = openNodeDatabase();
await migrate(db);
await upsertDevice(db, { id: deviceId, address: 'simulator', model });
await saveSimulation(db, deviceId, data, until);
const deps = {
  sha256: async (bytes: Uint8Array) =>
    new Uint8Array(createHash('sha256').update(bytes).digest()),
  randomBytes: (length: number) => new Uint8Array(randomBytes(length)),
};
await queueBatches(db, deviceId, deps);
const summary = await sendBatches(
  db,
  payload => post('/v1/sync/batches', payload),
  deps,
);
const pending = await db.all<{ status: string; error: string | null }>(
  "SELECT DISTINCT status, error FROM outbox_batches WHERE status <> 'acked'",
);
db.close();

console.log(`Device ${deviceId} (${model}) of ${user}, source=simulator`);
console.log(
  `${data.samples.length} minutes and ${data.nights.length} nights in ${summary.acked} batches`,
);
if (pending.length > 0) {
  // http_409: the generator changed since this band was uploaded. Use another seed.
  console.error('Not everything was accepted:', pending);
  process.exitCode = 1;
}
