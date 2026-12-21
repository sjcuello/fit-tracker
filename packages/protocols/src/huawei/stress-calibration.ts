// SPDX-License-Identifier: AGPL-3.0-or-later
// Stress calibration and automatic stress, ported from Gadgetbridge devices/huawei/packets/{HrRriTest,Stress,DataSync}.java,
// service/devices/huawei/{HuaweiStressCalibration,datasync/HuaweiDataSyncEmotion}.java and requests/SetStressRequest.java
// @ b7bbf2c3b. See ./index.ts for attribution.

import { HuaweiCodecError } from './errors.ts';
import type { FileLink } from './file-download.ts';
import { calculateLevel, calculateNormalizedFinalScore, calculateScoreFactor, calculateStressHrvParameters } from './stress-hrv.ts';
import { getNested, getUint, parseTlv, tlvValue, type Tlv } from './tlv.ts';

export const RRI_TEST_SERVICE_ID = 0x19;
const RRI_OPEN_CLOSE_ID = 0x01;
export const RRI_DATA_ID = 0x05;
export const STRESS_SERVICE_ID = 0x20;
export const AUTOMATIC_STRESS_ID = 0x09;
const DATA_SYNC_SERVICE_ID = 0x37;
const DATA_SYNC_CONFIG_ID = 0x01;
const EMOTION_CONFIG_ID = 900_500_028;
/** Expand capability bits: emotion switch, and DataSync config commands it travels on. */
export const EMOTION_CAPABILITY_BIT = 206;
export const DATA_SYNC_CONFIG_CAPABILITY_BIT = 83;
const TIMEOUT_MS = 5000;

export const rriTestRequest = (open: boolean): Tlv => [{ tag: 0x01, value: tlvValue.u8(open ? 3 : 4) }];

/** One 0x19/0x05 push: 0x82{0x83{0x04 rri ms, 0x05 signal quality}…}. */
export function parseRriData(tlv: Tlv): { rri: number; sqi: number }[] {
  return (getNested(tlv, 0x82) ?? [])
    .filter(({ tag }) => tag === 0x83)
    .map(({ value }) => {
      const sub = parseTlv(value);
      return { rri: getUint(sub, 0x04) ?? 0, sqi: getUint(sub, 0x05) ?? 0 };
    });
}

export interface StressCalibration {
  score: number;
  /** The 10 HRV parameters; the band takes them plus two zeros. */
  features: number[];
  /** Unix seconds. */
  endTime: number;
}

/** 0x20/0x09: 1 with the calibration turns automatic stress on, 2 turns it off. */
export function automaticStressRequest(calibration?: StressCalibration): Tlv {
  if (!calibration) return [{ tag: 0x01, value: tlvValue.u8(2) }];
  const features = new Uint8Array(48);
  const view = new DataView(features.buffer);
  [...calibration.features, 0, 0].slice(0, 12).forEach((f, i) => view.setFloat32(i * 4, f));
  return [
    { tag: 0x01, value: tlvValue.u8(1) },
    { tag: 0x02, value: tlvValue.u8(calibration.score) },
    { tag: 0x03, value: features },
    { tag: 0x04, value: tlvValue.u32(calibration.endTime) },
  ];
}

/** DataSync config 0x37/0x01 for the emotion switch (HuaweiDataSyncEmotion). */
export const emotionRequest = (on: boolean): Tlv => [
  { tag: 0x01, value: tlvValue.string('hw.health.emotion') },
  { tag: 0x02, value: tlvValue.string('hw.watch.health.emotion') },
  {
    tag: 0x83,
    value: tlvValue.nested([
      {
        tag: 0x84,
        value: tlvValue.nested([
          { tag: 0x05, value: tlvValue.u32(EMOTION_CONFIG_ID) },
          { tag: 0x06, value: tlvValue.u8(1) },
          { tag: 0x07, value: tlvValue.nested([{ tag: 0x01, value: tlvValue.u8(on ? 1 : 0) }]) },
        ]),
      },
    ]),
  },
];

export interface RriMeasurement {
  rri: number[];
  sqi: number[];
  /** Unix seconds. */
  startTime: number;
  endTime: number;
}

/** Opens the band's live RR test, keeps the samples with signal quality for `ms`, then closes it. */
export async function measureRri(link: FileLink, ms = 60_000): Promise<RriMeasurement> {
  const rri: number[] = [];
  const sqi: number[] = [];
  const unsubscribe = link.onUnsolicited((message) => {
    if (message.serviceId !== RRI_TEST_SERVICE_ID || message.commandId !== RRI_DATA_ID || message.kind !== 'tlv') return;
    for (const sample of parseRriData(message.tlv)) {
      if (sample.sqi === 0) continue;
      rri.push(sample.rri);
      sqi.push(sample.sqi);
    }
  });
  const startTime = Date.now();
  try {
    await link.send({ serviceId: RRI_TEST_SERVICE_ID, commandId: RRI_OPEN_CLOSE_ID, tlv: rriTestRequest(true), sliced: true });
    await new Promise((resolve) => setTimeout(resolve, ms));
  } finally {
    await link.send({ serviceId: RRI_TEST_SERVICE_ID, commandId: RRI_OPEN_CLOSE_ID, tlv: rriTestRequest(false), sliced: true }).catch(() => undefined);
    unsubscribe();
  }
  return { rri, sqi, startTime: Math.floor(startTime / 1000), endTime: Math.floor(Date.now() / 1000) };
}

/** HRV parameters and score of a measurement, or undefined when there is too little signal. */
export function stressCalibration({ rri, sqi, startTime, endTime }: RriMeasurement): (StressCalibration & { level: number }) | undefined {
  const features = calculateStressHrvParameters(rri, sqi, endTime - startTime);
  if (!features || features.length !== 10) return undefined;
  const score = calculateNormalizedFinalScore(calculateScoreFactor(features));
  return { score, level: calculateLevel(score), features, endTime };
}

/**
 * Writes the setting; GB never waits for a reply, so silence counts as sent.
 * Returns whether the band answered.
 */
async function write(link: FileLink, serviceId: number, commandId: number, tlv: Tlv): Promise<boolean> {
  try {
    const status = getUint(await link.exchange({ serviceId, commandId, tlv, sliced: true, timeoutMs: TIMEOUT_MS }), 0x7f);
    if (status !== undefined && status !== 100_000) {
      throw new HuaweiCodecError('COMMAND_REJECTED', `0x${serviceId.toString(16)}/0x${commandId.toString(16)} rejected with status ${status}`);
    }
    return true;
  } catch (error) {
    if (error instanceof HuaweiCodecError && error.code === 'TIMEOUT') return false;
    throw error;
  }
}

/** Off when calibration is undefined. The emotion switch goes first, as in GB, when the band has it. */
export async function setAutomaticStress(
  link: FileLink,
  calibration: StressCalibration | undefined,
  emotion: boolean,
): Promise<{ emotionAnswered?: boolean; stressAnswered?: boolean }> {
  const result: { emotionAnswered?: boolean; stressAnswered?: boolean } = {};
  if (emotion) result.emotionAnswered = await write(link, DATA_SYNC_SERVICE_ID, DATA_SYNC_CONFIG_ID, emotionRequest(calibration !== undefined));
  // GB sends only the emotion switch to turn off when the band has it.
  if (calibration || !emotion) result.stressAnswered = await write(link, STRESS_SERVICE_ID, AUTOMATIC_STRESS_ID, automaticStressRequest(calibration));
  return result;
}
