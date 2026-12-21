// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  stepCountRequest as stepCountRequestFrame,
  stepCountResponse,
  stepDataRequest as stepDataRequestFrame,
  stepDataResponse,
  stepDataResponseNoCount,
  stepDataResponseSingleByte,
  stepDataResponseSpo,
} from './__fixtures__/gadgetbridge-vectors.ts';
import { decodeZeroIv, encodeZeroIv } from './__fixtures__/zero-iv.ts';
import {
  enableAutomaticHeartRate,
  enableAutomaticSpo2,
  fetchStepRecords,
  parseFitnessTotals,
  parseMessageCount,
  parseStepData,
  serializeTlv,
  stepCountRequest,
  stepDataRequest,
  tlvValue,
  type AuthRequest,
  type Tlv,
} from './index.ts';

describe('step data (TestFitnessData vectors)', () => {
  it('serializes count and data requests identically to Gadgetbridge', async () => {
    assert.deepEqual(await encodeZeroIv(0x07, 0x0a, stepCountRequest(0x01020304, 0x10203040)), [stepCountRequestFrame]);
    assert.deepEqual(await encodeZeroIv(0x07, 0x0b, stepDataRequest(0x1337)), [stepDataRequestFrame]);
  });

  it('parses the record count', async () => {
    assert.equal(parseMessageCount(await decodeZeroIv(stepCountResponse)), 0x1337);
  });

  it('parses minutes, including malformed ones', async () => {
    const record = parseStepData(await decodeZeroIv(stepDataResponse));
    assert.equal(record.number, 0x1337);
    assert.equal(record.timestamp, 0xcafebeef);
    assert.deepEqual(record.samples, [
      { timestamp: 0xcafebeef, unknown: [], error: 'Data is missing feature bitmap.' },
      { timestamp: 0xcafebf2b, unknown: [], error: 'Data is too short for selected features.' },
      { timestamp: 0xcafebf67, unknown: [], steps: 1, calories: 2, distance: 3 },
      { timestamp: 0xcafebf67, unknown: [{ bitmap: 1, tag: 0x01, value: 1 }] },
    ]);
  });

  it('reads single-byte fields: unknown 0x20 and heart rate 0x40', async () => {
    const record = parseStepData(await decodeZeroIv(stepDataResponseSingleByte));
    assert.deepEqual(record.samples, [
      { timestamp: 0x02, unknown: [{ bitmap: 1, tag: 0x20, value: 1 }] },
      { timestamp: 0x3e, unknown: [], heartRate: 2 },
    ]);
  });

  it('reads SpO2 from the second bitmap', async () => {
    const [sample] = parseStepData(await decodeZeroIv(stepDataResponseSpo)).samples;
    assert.deepEqual(sample, { timestamp: 0xcafebeef, unknown: [], spo2: 0x42 });
  });

  it('rejects a record without number, like Gadgetbridge', async () => {
    const tlv = await decodeZeroIv(stepDataResponseNoCount);
    assert.throws(() => parseStepData(tlv), { code: 'MALFORMED_TLV' });
  });
});

const record = (number: number, minutes: { offset: number; data: number[] }[]): Tlv => [
  {
    tag: 0x81,
    value: serializeTlv([
      { tag: 0x02, value: tlvValue.u16(number) },
      { tag: 0x03, value: tlvValue.u32(1_766_000_000) },
      ...minutes.map(({ offset, data }) => ({
        tag: 0x84,
        value: serializeTlv([
          { tag: 0x05, value: tlvValue.u8(offset) },
          { tag: 0x06, value: Uint8Array.from(data) },
        ]),
      })),
    ]),
  },
];

describe('step data beyond the vectors', () => {
  it('keeps heart rates above 127 unsigned (Gadgetbridge reads them signed)', () => {
    const [sample] = parseStepData(record(0, [{ offset: 0, data: [0x42, 0x00, 0x64, 0xb4] }])).samples;
    assert.deepEqual(sample, { timestamp: 1_766_000_000, unknown: [], steps: 100, heartRate: 180 });
  });

  it('reads resting heart rate and full bitmap 1', () => {
    const data = [0x80 | 0x4e, 0x02, 0x01, 0x2c, 0x00, 0x10, 0x00, 0xc8, 0x55, 0x3c];
    const [sample] = parseStepData(record(0, [{ offset: 1, data }])).samples;
    assert.deepEqual(sample, {
      timestamp: 1_766_000_060,
      unknown: [],
      steps: 300,
      calories: 16,
      distance: 200,
      heartRate: 0x55,
      restingHeartRate: 0x3c,
    });
  });

  it('sums today totals', () => {
    const sub = (steps: number, calories: number, distance: number) => ({
      tag: 0x83,
      value: serializeTlv([
        { tag: 0x05, value: tlvValue.u32(steps) },
        { tag: 0x06, value: tlvValue.u16(calories) },
        { tag: 0x07, value: tlvValue.u32(distance) },
      ]),
    });
    const tlv = [{ tag: 0x81, value: serializeTlv([sub(1000, 50, 700), sub(234, 10, 150)]) }];
    assert.deepEqual(parseFitnessTotals(tlv), { steps: 1234, calories: 60, distance: 850 });
  });

  it('fetches every record and never loops on a confused band', async () => {
    const asked: number[] = [];
    const band = (numbers: number[]) => async (req: AuthRequest): Promise<Tlv> => {
      if (req.commandId === 0x0a) return [{ tag: 0x81, value: serializeTlv([{ tag: 0x02, value: tlvValue.u16(3) }]) }];
      const index = (req.tlv[0]!.value[2]! << 8) | req.tlv[0]!.value[3]!;
      asked.push(index);
      return record(numbers[index] ?? index, [{ offset: 0, data: [0x02, 0x00, 0x05] }]);
    };
    assert.equal((await fetchStepRecords(band([0, 1, 2]), 0, 1)).length, 3);
    assert.deepEqual(asked, [0, 1, 2]);

    asked.length = 0;
    await fetchStepRecords(band([5]), 0, 1); // band jumps past the count: stop
    assert.deepEqual(asked, [0]);
  });

  it('enables automatic heart rate and SpO2, and reports a rejection', async () => {
    const band = (commandId: number, status: number) => async (req: AuthRequest): Promise<Tlv> => {
      assert.equal(req.serviceId, 0x07);
      assert.equal(req.commandId, commandId);
      assert.deepEqual(serializeTlv(req.tlv), Uint8Array.of(0x01, 0x01, 0x01));
      return [{ tag: 0x7f, value: tlvValue.u32(status) }];
    };
    await enableAutomaticHeartRate(band(0x17, 100_000));
    await assert.rejects(enableAutomaticHeartRate(band(0x17, 100_009)), { code: 'COMMAND_REJECTED' });
    await enableAutomaticSpo2(band(0x24, 100_000));
    await assert.rejects(enableAutomaticSpo2(band(0x24, 100_009)), { code: 'COMMAND_REJECTED' });
  });

  it('leaves out vital signs the band did not measure', () => {
    // Seen on the Band 10: heart rate 64 with resting heart rate 0.
    const minute = (hr: number, spo2: number, resting: number) =>
      parseStepData(record(0, [{ offset: 0, data: [0xc0, 0x03, hr, spo2, resting] }])).samples[0]!;
    assert.equal(minute(64, 0, 0).heartRate, 64);
    assert.ok(!('spo2' in minute(64, 0, 0)) && !('restingHeartRate' in minute(64, 0, 0)));
    const invalid = minute(0xff, 0xff, 0xff);
    assert.ok(!('heartRate' in invalid) && !('spo2' in invalid) && !('restingHeartRate' in invalid));
  });
});
