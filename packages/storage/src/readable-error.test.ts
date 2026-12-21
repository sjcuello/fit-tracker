import assert from 'node:assert/strict';
import { test } from 'node:test';

import { noDataYet, readableError } from './readable-error.ts';

const REJECTED = "Call to function 'HuaweiBle.connect' has been rejected.\n→ Caused by: ";

test('GATT 133 while connecting asks to bring the band closer', () => {
  assert.equal(
    readableError(new Error(`${REJECTED}Disconnected (GATT status 133)`)),
    'No se pudo conectar con la pulsera. Acercala al teléfono y probá de nuevo.',
  );
});

test('a connect timeout says the band did not answer', () => {
  assert.equal(
    readableError(new Error(`${REJECTED}kotlinx.coroutines.TimeoutCancellationException: Timed out waiting for 10000 ms`)),
    'La pulsera no respondió a tiempo. ¿Está cerca y con batería?',
  );
});

test('a request the band never answered says the same', () => {
  assert.equal(
    readableError(new Error('No reply to 0x07/0x0b in 5000 ms')),
    'La pulsera no respondió a tiempo. ¿Está cerca y con batería?',
  );
});

test('a file the band does not have yet is expected, not a failure', () => {
  const refused = new Error('File download refused with status 144001');
  assert.ok(noDataYet(refused));
  assert.equal(readableError(refused), 'La pulsera todavía no tiene esos datos.');
  assert.ok(!noDataYet(new Error('File download refused with status 144002')));
});

test('messages already meant for the person are kept', () => {
  for (const text of ['La pulsera ya se está usando', 'Sin conexión con la API', 'La API respondió 500: la sesión sigue abierta']) {
    assert.equal(readableError(new Error(text)), text);
  }
});

test('anything unknown keeps its original text, errors or not', () => {
  assert.equal(readableError(new Error('estado 144001')), 'estado 144001');
  assert.equal(readableError('algo raro'), 'algo raro');
});
