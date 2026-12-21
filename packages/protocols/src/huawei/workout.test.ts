// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseWorkoutCount,
  parseWorkoutTotals,
  serializeTlv,
  tlvValue,
  workoutCountRequest,
  workoutTotalsRequest,
  type Tlv,
} from './index.ts';

// Built after the layout Gadgetbridge parses in Workout.java: there are no captured vectors yet.
const nested = (tag: number, entries: Tlv) => ({ tag, value: serializeTlv(entries) });
const u16 = (tag: number, v: number) => ({ tag, value: tlvValue.u16(v) });
const u32 = (tag: number, v: number) => ({ tag, value: tlvValue.u32(v) });

describe('workouts (service 0x17)', () => {
  it('asks for the count with the range inside 0x81', () => {
    assert.deepEqual(
      serializeTlv(workoutCountRequest(1, 2)),
      Uint8Array.of(0x81, 0x0c, 0x03, 0x04, 0, 0, 0, 1, 0x04, 0x04, 0, 0, 0, 2),
    );
    assert.deepEqual(serializeTlv(workoutTotalsRequest(5)), Uint8Array.of(0x81, 0x04, 0x02, 0x02, 0, 5));
  });

  it('lists the workouts and drops the empty trailing entry', () => {
    const workout = (number: number, data: number) => nested(0x85, [u16(0x06, number), u16(0x07, data), u16(0x08, 0)]);
    const reply = [nested(0x81, [u16(0x02, 2), workout(7, 3), workout(0, 0)])];
    assert.deepEqual(parseWorkoutCount(reply), [{ number: 7, dataCount: 3, paceCount: 0 }]);
    assert.deepEqual(parseWorkoutCount([nested(0x81, [u16(0x02, 0)])]), []);
    assert.throws(() => parseWorkoutCount([u32(0x7f, 100_009)]), { code: 'COMMAND_REJECTED' });
    assert.doesNotThrow(() => parseWorkoutCount([u32(0x7f, 100_000), { tag: 0x81, value: tlvValue.nested([{ tag: 0x02, value: tlvValue.u16(0) }]) }]));
  });

  it('reads the totals of a walk and leaves out what the band did not send', () => {
    const reply = [
      nested(0x81, [
        u16(0x02, 7),
        u32(0x04, 1_800_000_000),
        u32(0x05, 1_800_000_600),
        u32(0x06, 35_000),
        u32(0x08, 812),
        { tag: 0x0c, value: Uint8Array.of(80, 112) },
        { tag: 0x14, value: Uint8Array.of(1) },
      ]),
    ];
    assert.deepEqual(parseWorkoutTotals(reply), {
      number: 7,
      startTime: 1_800_000_000,
      endTime: 1_800_000_600,
      type: 1,
      calories: 35_000,
      steps: 812,
      minHeartRate: 80,
      maxHeartRate: 112,
    });
    assert.throws(() => parseWorkoutTotals([nested(0x81, [u16(0x02, 7)])]), { code: 'MALFORMED_TLV' });
  });
});
