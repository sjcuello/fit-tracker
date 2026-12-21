import assert from 'node:assert/strict';
import { test } from 'node:test';
import { automaticStressRequest, emotionRequest, parseRriData, rriTestRequest } from './stress-calibration.ts';
import { serializeTlv, tlvValue } from './tlv.ts';

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

test('RR test open/close and samples', () => {
  assert.equal(hex(serializeTlv(rriTestRequest(true))), '010103');
  assert.equal(hex(serializeTlv(rriTestRequest(false))), '010104');
  const sample = (rri: number, sqi: number) => ({
    tag: 0x83,
    value: tlvValue.nested([
      { tag: 0x04, value: tlvValue.u16(rri) },
      { tag: 0x05, value: tlvValue.u8(sqi) },
    ]),
  });
  const tlv = [{ tag: 0x82, value: tlvValue.nested([sample(812, 1), sample(790, 0)]) }];
  assert.deepEqual(parseRriData(tlv), [
    { rri: 812, sqi: 1 },
    { rri: 790, sqi: 0 },
  ]);
});

test('automatic stress on carries score, 12 big-endian floats and time; off is status 2 only', () => {
  const on = automaticStressRequest({ score: 42, features: [1, 0.5, 0, 0, 0, 0, 0, 0, 0, 2], endTime: 0x01020304 });
  assert.deepEqual(on.map((e) => e.tag), [0x01, 0x02, 0x03, 0x04]);
  assert.equal(hex(on[1]!.value), '2a');
  assert.equal(on[2]!.value.length, 48);
  assert.equal(hex(on[2]!.value.slice(0, 8)), '3f8000003f000000');
  assert.equal(hex(on[2]!.value.slice(36, 48)), '400000000000000000000000');
  assert.equal(hex(on[3]!.value), '01020304');
  assert.equal(hex(serializeTlv(automaticStressRequest())), '010102');
});

test('emotion switch nests config id, action and state', () => {
  const body = hex(serializeTlv(emotionRequest(true)));
  assert.ok(body.startsWith(hex(serializeTlv([{ tag: 0x01, value: tlvValue.string('hw.health.emotion') }]))));
  // 0x83{0x84{0x05 900500028, 0x06 1, 0x07{0x01 1}}}
  assert.ok(body.endsWith('8310840e050435ac8a3c0601010703010101'));
});
