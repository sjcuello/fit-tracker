import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backgroundRun, readingDue, UPLOAD_EVERY_MS, uploadDue, type BackgroundSteps } from './background-run.ts';

const AT = 1_766_000_000_000;

function steps(overrides: Partial<BackgroundSteps> = {}) {
  const calls: string[] = [];
  const all: BackgroundSteps = {
    hasPermission: async () => (calls.push('permission'), true),
    read: async () => (calls.push('read'), { saved: 3 }),
    cannotSend: async () => (calls.push('cannotSend'), undefined),
    send: async () => (calls.push('send'), 'Envío: 1 lote confirmado'),
    ...overrides,
  };
  return { all, calls };
}

test('reads and sends, like "Actualizar"', async () => {
  const { all, calls } = steps();
  assert.deepEqual(await backgroundRun(all, AT), {
    at: AT,
    ok: true,
    detail: 'Lectura: 3 minutos nuevos o corregidos. Envío: 1 lote confirmado',
  });
  assert.deepEqual(calls, ['permission', 'read', 'cannotSend', 'send']);
});

test('without the permission it never touches the band', async () => {
  const { all, calls } = steps({ hasPermission: async () => false });
  assert.deepEqual(await backgroundRun(all, AT), { at: AT, ok: false, detail: 'Falta el permiso de Bluetooth' });
  assert.deepEqual(calls, []);
});

test('a band out of reach stops the run before sending', async () => {
  const { all, calls } = steps({
    read: async () => {
      throw new Error('No se pudo conectar');
    },
  });
  assert.deepEqual(await backgroundRun(all, AT), { at: AT, ok: false, detail: 'Lectura: No se pudo conectar' });
  assert.deepEqual(calls, ['permission']);
});

test('keeps what it read when it may not send', async () => {
  const { all, calls } = steps({
    read: async () => ({ saved: 1, sleepError: 'estado 144001' }),
    cannotSend: async () => 'falta iniciar sesión',
  });
  assert.deepEqual(await backgroundRun(all, AT), {
    at: AT,
    ok: true,
    detail: 'Lectura: 1 minuto nuevo o corregido, sueño sin leer (estado 144001). No se envió: falta iniciar sesión',
  });
  assert.deepEqual(calls, ['permission']);
});

test('a failed send keeps the reading in the report', async () => {
  const { all } = steps({
    send: async () => {
      throw new Error('Sin conexión con la API: los datos quedan en el teléfono');
    },
  });
  assert.deepEqual(await backgroundRun(all, AT), {
    at: AT,
    ok: false,
    detail: 'Lectura: 3 minutos nuevos o corregidos. Envío: Sin conexión con la API: los datos quedan en el teléfono',
  });
});

test('never throws: the task always records something', async () => {
  const { all } = steps({
    hasPermission: async () => {
      throw new Error('Keystore no disponible');
    },
  });
  assert.deepEqual(await backgroundRun(all, AT), { at: AT, ok: false, detail: 'Keystore no disponible' });
});

test('opening the app reads only when the last reading is 15 minutes old or more', () => {
  assert.equal(readingDue(undefined, AT), true);
  assert.equal(readingDue(AT - 14 * 60_000, AT), false);
  assert.equal(readingDue(AT - 15 * 60_000, AT), true);
});

test('an automatic send goes when never sent, after the interval, or when the clock went backwards', () => {
  assert.equal(uploadDue(undefined, AT), true);
  assert.equal(uploadDue(AT - UPLOAD_EVERY_MS + 1, AT), false);
  assert.equal(uploadDue(AT - UPLOAD_EVERY_MS, AT), true);
  assert.equal(uploadDue(AT + 60_000, AT), true);
});
