// Fills the local API with synthetic data, through the same path as the app: SQLite, outbox, API.
// pnpm simulate alice --days 7 --seed 1 [--no-hrv]

import { createHash, randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';

import { devSessionSchema } from '@fit-tracker/contracts';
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

const post = async (path: string, body: string, token?: string) => {
  const response = await fetch(API + path, {
    method: 'POST',
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'content-type': 'application/json',
    },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  return {
    status: response.status,
    body: await response.json().catch((): unknown => undefined),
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

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const session = await post(
  '/v1/auth/dev/login',
  JSON.stringify({ user }),
).catch(() => fail(`No API at ${API}: docker compose up -d`));
const token = devSessionSchema.safeParse(session.body).data?.accessToken;
if (!token) fail(`The API answered ${session.status} to the login`);
const registered = await post(
  '/v1/devices',
  JSON.stringify({ id: deviceId, manufacturer: 'Synthetic', model }),
  token,
);
if (registered.status === 401)
  fail(`${user} is not in the database: pnpm db:seed:local`);
if (registered.status === 500)
  fail('The API failed. On a new database: pnpm db:migrate:local');
if (registered.status !== 200)
  fail(`The API answered ${registered.status} to the registration`);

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
  payload => post('/v1/sync/batches', payload, token),
  deps,
);
const pending = await db.all<{ status: string; error: string | null }>(
  "SELECT DISTINCT status, error FROM outbox_batches WHERE status <> 'acked'",
);
db.close();

console.log(`Device ${deviceId} (${model}) of ${user}, source=simulator`);
console.log(
  `${data.samples.length} minutes, ${data.nights.length} nights and ${data.workouts.length} workouts in ${summary.acked} batches`,
);
if (pending.length > 0) {
  // http_409: the generator changed since this band was uploaded. Use another seed.
  console.error('Not everything was accepted:', pending);
  process.exitCode = 1;
}
