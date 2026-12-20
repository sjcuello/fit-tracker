import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AuthRequest } from './auth.ts';
import type { Capabilities } from './capabilities.ts';
import {
  acceptAgreementRequest,
  setTimeRequest,
  setupDevice,
} from './device-setup.ts';
import {
  getBytes,
  getNested,
  getString,
  parseTlv,
  serializeTlv,
  tlvValue,
  type Tlv,
} from './tlv.ts';

const hex = (bytes: Uint8Array | undefined) =>
  Buffer.from(bytes ?? []).toString('hex');

function fakeLink(reply: (request: AuthRequest) => Tlv = () => []) {
  const calls: {
    kind: 'exchange' | 'send';
    serviceId: number;
    commandId: number;
    tlv: Tlv;
  }[] = [];
  return {
    calls,
    link: {
      exchange: async (request: AuthRequest) => {
        calls.push({ kind: 'exchange', ...request });
        return reply(request);
      },
      send: async (request: Omit<AuthRequest, 'timeoutMs'>) => {
        calls.push({ kind: 'send', ...request });
      },
    },
  };
}

function bitmap(...bits: number[]) {
  const map = new Uint8Array(32);
  for (const n of bits) map[n >> 3]! |= 1 << (n & 7);
  return map;
}

const fullCaps: Capabilities = {
  services: [0x01, 0x1a],
  commands: new Map([
    [0x01, [0x30, 0x31, 0x35]],
    [0x1a, [0x05, 0x06]],
  ]),
  expandCapabilities: bitmap(109, 182, 0xac),
};
const clock = { now: 1_766_000_000, offsetMinutes: -180, deviceName: 'Band' };

test('setTimeRequest encodes seconds and the UTC offset like Gadgetbridge', () => {
  const tlv = setTimeRequest({ now: 0x01020304, offsetMinutes: -180 });
  assert.equal(hex(getBytes(tlv, 0x01)), '01020304');
  assert.equal(hex(getBytes(tlv, 0x02)), '8300');
  assert.equal(
    hex(getBytes(setTimeRequest({ now: 0, offsetMinutes: 330 }), 0x02)),
    '051e',
  );
  assert.equal(
    hex(getBytes(setTimeRequest({ now: 0, offsetMinutes: -210 }), 0x02)),
    '83e2',
  );
});

test('acceptAgreementRequest nests the three statements', () => {
  const list = getNested(acceptAgreementRequest(1234), 0x81)!;
  const names = list.map(entry => getString(parseTlv(entry.value), 0x03));
  assert.deepEqual(names, [
    'software_update_service_statement',
    'device_information_management',
    'user_license_agreement',
  ]);
  assert.equal(getString(parseTlv(list[2]!.value), 0x06), '1234');
});

test('setupDevice runs the steps in Gadgetbridge order and does not wait on setup status', async () => {
  const { link, calls } = fakeLink();
  const results = await setupDevice(link, fullCaps, clock);
  assert.deepEqual(
    calls.map(c => [c.kind, c.serviceId, c.commandId]),
    [
      ['exchange', 0x01, 0x07],
      ['exchange', 0x01, 0x05],
      ['exchange', 0x1a, 0x05],
      ['exchange', 0x01, 0x31],
      ['exchange', 0x01, 0x30],
      ['exchange', 0x01, 0x3f],
      ['send', 0x01, 0x3e],
      ['exchange', 0x01, 0x3d],
      ['exchange', 0x01, 0x35],
    ],
  );
  assert.equal(hex(serializeTlv(calls[2]!.tlv)), '010100030101'); // no account, pairing optimization
  assert.equal(
    results.find(r => r.step === 'setupDeviceStatus')?.outcome,
    'sent',
  );
  assert.ok(results.every(r => r.outcome === 'ok' || r.outcome === 'sent'));
});

test('setupDevice only sends the time when the band declares nothing else', async () => {
  const { link, calls } = fakeLink();
  const results = await setupDevice(
    link,
    { services: [0x01], commands: new Map() },
    clock,
  );
  assert.deepEqual(
    calls.map(c => c.commandId),
    [0x07, 0x05],
  );
  assert.equal(results.filter(r => r.outcome === 'skipped').length, 7);
});

test('a rejected or failed step is reported and the rest still run', async () => {
  const { link, calls } = fakeLink(request => {
    if (request.commandId === 0x30)
      return [{ tag: 0x7f, value: tlvValue.u32(100_009) }];
    if (request.commandId === 0x31) throw new Error('timeout');
    return [{ tag: 0x7f, value: tlvValue.u32(100_000) }];
  });
  const results = await setupDevice(link, fullCaps, clock);
  assert.deepEqual(
    results.find(r => r.step === 'acceptAgreement'),
    { step: 'acceptAgreement', outcome: 'rejected', status: 100_009 },
  );
  assert.deepEqual(
    results.find(r => r.step === 'settingRelated'),
    { step: 'settingRelated', outcome: 'failed', error: 'timeout' },
  );
  assert.equal(results.find(r => r.step === 'time')?.outcome, 'ok');
  assert.equal(calls.length, 9);
});
