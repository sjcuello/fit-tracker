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

test('the nickname wins, and an unpaired band says so', () => {
  const at = '2026-12-20T03:00:00.000Z';
  const band = { id: '6b0c3c6f-0d0e-4a51-9a54-0c7f6f0b9a11', manufacturer: 'Huawei', model: 'Band 10', createdAt: at, updatedAt: at };
  assert.equal(deviceLabel({ ...band, nickname: 'Band de Santi' }, [band], zone), 'Band de Santi');
  assert.equal(deviceLabel({ ...band, unpairedAt: at }, [band], zone), 'Huawei Band 10 (desvinculada)');
});
