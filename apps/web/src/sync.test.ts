import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Device, SyncStatus } from '@fit-tracker/contracts';

import { HOUR } from './day.ts';
import { syncLines } from './sync.ts';

const zone = 'America/Argentina/Cordoba';
const band: Device = {
  id: '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a',
  manufacturer: 'Huawei',
  model: 'Band 10',
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-01T12:00:00Z',
};
const committedAt = '2026-12-21T17:05:00Z';
const status = (device: Partial<SyncStatus['devices'][number]>): SyncStatus => ({
  devices: [{ deviceId: band.id, batches: 0, sources: [], ...device }],
});
const uploaded = {
  batches: 12,
  lastBatch: {
    batchId: band.id,
    status: 'committed' as const,
    inserted: 3,
    updated: 0,
    duplicateOrOlder: 0,
    committedAt,
  },
};

test('a band that never uploaded says so, not a date nor a 0', () => {
  const [line] = syncLines(status({}), [band], zone, Date.parse(committedAt));
  assert.equal(line!.name, 'Huawei Band 10');
  assert.equal(line!.upload, 'Todavía no subió datos.');
  assert.equal(line!.late, false);
  assert.deepEqual(line!.sources, []);
});

test('the last upload is in the local zone, and late after six hours', () => {
  const at = (hours: number) => Date.parse(committedAt) + hours * HOUR;
  const [line] = syncLines(status(uploaded), [band], zone, at(1));
  assert.equal(
    line!.upload,
    'Última subida: 21/12/2026 14:05 (12 lotes recibidos).',
  );
  assert.equal(line!.late, false);
  assert.equal(syncLines(status(uploaded), [band], zone, at(7))[0]!.late, true);
});

test('each source tells its newest minute and night, and what it lacks', () => {
  const [line] = syncLines(
    status({
      ...uploaded,
      sources: [
        { source: 'huawei_history', lastMinuteAt: '2026-12-21T16:59:00Z' },
      ],
    }),
    [band],
    zone,
    Date.parse(committedAt),
  );
  assert.deepEqual(line!.sources, [
    'Medido por la pulsera: último minuto 21/12/2026 13:59; fin de la última noche sin datos.',
  ]);
});
