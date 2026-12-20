// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { concatBytes } from './tlv.ts';
import { parseSequenceFile, parseSleepStages, parseSleepSummary, serializeTlv, sleepStagesStart, tlvValue, type SequenceRecord } from './index.ts';

// No upstream vectors and no own capture yet: these files are built from the format as
// Gadgetbridge reads it, so they check the port, not wire compatibility with the Band 10.

const u16 = (v: number) => tlvValue.u16(v);
const u32 = (v: number) => tlvValue.u32(v);

function record(r: { start: number; end: number; version?: number; summaryType?: number; summary?: Uint8Array; details?: Uint8Array }) {
  const summary = r.summary ?? new Uint8Array(0);
  const details = r.details ?? new Uint8Array(0);
  const header = concatBytes([u32(r.start), u32(r.end), Uint8Array.of(r.version ?? 1, r.summaryType ?? 2), u16(summary.length), u32(details.length), new Uint8Array(16)]);
  return concatBytes([header, summary, details]);
}

const file = (...records: Uint8Array[]) =>
  concatBytes([u32(0), u32(700_013), u16(1), u16(1), new Uint8Array(20), ...records]);

/** One dictionary field as the band nests it: outer container > inner container > id/type/value. */
const field = (id: number, dataType: number, value: Uint8Array) =>
  ({ tag: 0x81, value: serializeTlv([{ tag: 0x82, value: serializeTlv([{ tag: 0x03, value: u32(id) }, { tag: 0x04, value: tlvValue.u8(dataType) }, { tag: 0x05, value }]) }]) });

const f64 = (v: number) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, v);
  return b;
};

const stage = (seconds: number, code: number) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setUint32(0, seconds, true);
  b[4] = code;
  return b;
};

describe('sequence_data file', () => {
  it('reads the header and every record with its summary and details', () => {
    const parsed = parseSequenceFile(
      file(
        record({ start: 100, end: 200, summary: Uint8Array.of(1, 2, 3), details: stage(60, 1) }),
        record({ start: 300, end: 400 }),
      ),
    );
    assert.equal(parsed.dictId, 700_013);
    assert.deepEqual(
      parsed.records.map((r) => [r.startTime, r.endTime, r.summary?.length, r.details?.length]),
      [
        [100, 200, 3, 8],
        [300, 400, undefined, undefined],
      ],
    );
  });

  it('skips the summary of an unknown data version instead of misreading it as the next record', () => {
    const parsed = parseSequenceFile(file(record({ start: 1, end: 2, version: 9, summary: Uint8Array.of(7, 7) }), record({ start: 3, end: 4 })));
    assert.deepEqual(parsed.records.map((r) => [r.startTime, r.summary]), [[1, undefined], [3, undefined]]);
  });

  it('rejects a truncated record or trailing bytes instead of crashing', () => {
    const full = file(record({ start: 1, end: 2, details: stage(60, 1) }));
    assert.throws(() => parseSequenceFile(full.slice(0, -1)), { code: 'MALFORMED_SEQUENCE' });
    assert.throws(() => parseSequenceFile(concatBytes([full, Uint8Array.of(0)])), { code: 'MALFORMED_SEQUENCE' });
    assert.throws(() => parseSequenceFile(new Uint8Array(10)), { code: 'MALFORMED_SEQUENCE' });
  });
});

describe('SLEEP_DETAILS summary', () => {
  const summaryRecord = (summary: Uint8Array): SequenceRecord => ({ startTime: 0, endTime: 0, dataVersion: 1, summaryType: 2, summary });

  it('maps dictionary fields by id, decoding integers, longs and doubles', () => {
    const summary = parseSleepSummary(
      summaryRecord(
        serializeTlv([
          field(700013878, 1, Uint8Array.of(48)), // avgHrv
          field(700013245, 4, u16(82)), // sleepScore
          field(700013298, 3, concatBytes([u32(0), u32(1_766_100_000)])), // bedTime, 8-byte long
          field(700013340, 6, f64(91.5)), // minOxygenSaturation
          field(700013786, 1, Uint8Array.of(1)), // validData
          field(700013999, 1, Uint8Array.of(5)), // unknown field: ignored
        ]),
      ),
    );
    assert.deepEqual(summary, { avgHrv: 48, sleepScore: 82, bedTime: 1_766_100_000, minOxygenSaturation: 91.5, validData: 1 });
  });

  it('drops values out of range and the -1.0f marker instead of storing nonsense', () => {
    const summary = parseSleepSummary(
      summaryRecord(
        serializeTlv([
          field(700013878, 1, Uint8Array.of(250)), // avgHrv over 200
          field(700013786, 1, Uint8Array.of(0xbf, 0x80, 0, 0)), // validData = -1.0f
          field(700013580, 1, Uint8Array.of(55)), // avgHeartRate
        ]),
      ),
    );
    assert.deepEqual(summary, { avgHeartRate: 55 });
  });

  it('only reads version 1 TLV summaries', () => {
    assert.equal(parseSleepSummary({ ...summaryRecord(Uint8Array.of()), summaryType: 1 }), undefined);
  });

  it('starts the stages at bed time only when the band supports it and the data is valid', () => {
    const s = { bedTime: 1_000_030, fallAsleepTime: 1_000_930, validData: 1 };
    assert.equal(sleepStagesStart(s, true), 1_000_020);
    assert.equal(sleepStagesStart(s, false), 1_000_920);
    assert.equal(sleepStagesStart({ bedTime: 5, fallAsleepTime: 1_000_930 }, true), 1_000_920);
  });
});

describe('sleep stages', () => {
  it('turns duration/stage records into consecutive segments, skipping invalid ones without advancing time', () => {
    const details = concatBytes([stage(1200, 1), stage(90, 3), stage(600, 3), stage(0, 2), stage(300, 2), stage(120, 4), stage(60, 9)]);
    assert.deepEqual(parseSleepStages(details, 1000), [
      { start: 1000, end: 2200, stage: 'light', code: 1 },
      { start: 2200, end: 2800, stage: 'deep', code: 3 },
      { start: 2800, end: 3100, stage: 'rem', code: 2 },
      { start: 3100, end: 3220, stage: 'awake', code: 4 },
      { start: 3220, end: 3280, stage: 'unknown', code: 9 },
    ]);
  });

  it('rejects a partial record (upstream checks length % 4 but reads 8 bytes per record)', () => {
    assert.throws(() => parseSleepStages(concatBytes([stage(60, 1), Uint8Array.of(0, 0, 0, 0)]), 0), { code: 'MALFORMED_SEQUENCE' });
  });
});
