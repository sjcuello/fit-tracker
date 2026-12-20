import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Device } from '@fit-tracker/contracts';

import { deviceLabel } from './devices.ts';

const device = (id: string, model: string, createdAt: string): Device => ({
  id,
  manufacturer: 'Huawei',
  model,
  createdAt,
  updatedAt: createdAt,
});
const zone = 'America/Argentina/Cordoba';

test('a unique name stays as it is', () => {
  const band = device('a', 'Band 10', '2026-12-01T12:00:00Z');
  const watch = device('b', 'Watch Fit', '2026-12-02T12:00:00Z');
  assert.equal(deviceLabel(band, [band, watch], zone), 'Huawei Band 10');
});

test('twins are told apart by when they were added, in the local zone', () => {
  const first = device('a', 'Band 10', '2026-12-01T02:30:00Z');
  const second = device('b', 'Band 10', '2026-12-19T17:05:00Z');
  const all = [first, second];
  assert.equal(
    deviceLabel(first, all, zone),
    'Huawei Band 10 (agregada el 30/11/2026 23:30)',
  );
  assert.equal(
    deviceLabel(second, all, zone),
    'Huawei Band 10 (agregada el 19/12/2026 14:05)',
  );
});
