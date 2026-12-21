// SPDX-License-Identifier: AGPL-3.0-or-later
// Workouts recorded on the band (service 0x17), ported from Gadgetbridge `Workout.java`
// (WorkoutCount 0x07, WorkoutTotals 0x08). Read-only: nothing here writes to the band.

import { HuaweiCodecError } from './errors.ts';
import { getBytes, getNested, getUint, parseTlv, serializeTlv, tlvValue, type Tlv } from './tlv.ts';

export const WORKOUT_SERVICE_ID = 0x17;
export const WORKOUT_COUNT_ID = 0x07;
export const WORKOUT_TOTALS_ID = 0x08;

const rejected = (tlv: Tlv, what: string) => {
  const status = getUint(tlv, 0x7f);
  // 100000 is the band's OK; it may come along with the data.
  if (status !== undefined && status !== 100_000) throw new HuaweiCodecError('COMMAND_REJECTED', `${what} rejected with status ${status}`);
};

/** Unlike the step count, the range goes inside 0x81. Unix seconds. */
export const workoutCountRequest = (start: number, end: number): Tlv => [
  {
    tag: 0x81,
    value: serializeTlv([
      { tag: 0x03, value: tlvValue.u32(start) },
      { tag: 0x04, value: tlvValue.u32(end) },
    ]),
  },
];

export interface WorkoutNumber {
  number: number;
  dataCount: number;
  paceCount: number;
}

/** The workouts of the range. Gadgetbridge #7305: some bands add an empty entry (number and data 0) at the end. */
export function parseWorkoutCount(tlv: Tlv): WorkoutNumber[] {
  rejected(tlv, 'Workout count');
  const container = getNested(tlv, 0x81) ?? [];
  if (getUint(container, 0x02) === undefined) throw new HuaweiCodecError('MALFORMED_TLV', 'Workout count without 0x81/0x02');
  return container
    .filter((e) => e.tag === 0x85)
    .map(({ value }) => {
      const sub = parseTlv(value);
      return { number: getUint(sub, 0x06) ?? 0, dataCount: getUint(sub, 0x07) ?? 0, paceCount: getUint(sub, 0x08) ?? 0 };
    })
    .filter((w) => w.number !== 0 || w.dataCount !== 0);
}

export const workoutTotalsRequest = (number: number): Tlv => [
  { tag: 0x81, value: serializeTlv([{ tag: 0x02, value: tlvValue.u16(number) }]) },
];

/** What the band says about one workout; a field it did not send stays absent, never 0. Times in Unix seconds. */
export interface WorkoutTotals {
  number: number;
  startTime: number;
  endTime: number;
  type?: number;
  calories?: number;
  distance?: number;
  steps?: number;
  totalTime?: number;
  duration?: number;
  minHeartRate?: number;
  maxHeartRate?: number;
}

export function parseWorkoutTotals(tlv: Tlv): WorkoutTotals {
  rejected(tlv, 'Workout totals');
  const c = getNested(tlv, 0x81) ?? [];
  const number = getUint(c, 0x02);
  const startTime = getUint(c, 0x04);
  const endTime = getUint(c, 0x05);
  if (number === undefined || startTime === undefined || endTime === undefined) {
    throw new HuaweiCodecError('MALFORMED_TLV', 'Workout totals without number, start or end');
  }
  const heart = getBytes(c, 0x0c);
  const optional = { type: 0x14, calories: 0x06, distance: 0x07, steps: 0x08, totalTime: 0x09, duration: 0x12 } as const;
  const totals: WorkoutTotals = { number, startTime, endTime };
  for (const [key, tag] of Object.entries(optional)) {
    const value = getUint(c, tag);
    if (value !== undefined) totals[key as keyof typeof optional] = value;
  }
  if (heart && heart.length >= 2) {
    totals.minHeartRate = heart[0];
    totals.maxHeartRate = heart[1];
  }
  return totals;
}
