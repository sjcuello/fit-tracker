// SPDX-License-Identifier: AGPL-3.0-or-later
// Activity goals over DataSync config 0x37/0x01, ported from Gadgetbridge
// service/devices/huawei/datasync/{HuaweiDataSyncGoals,HuaweiDataSyncSleepApnea}.java and devices/huawei/packets/DataSync.java
// @ b7bbf2c3b. See ./index.ts for attribution. The band also sends them on its own when they are changed on it (29/12).

import { getNested, getString, getUint, tlvValue, type Tlv } from './tlv.ts';

export const DATA_SYNC_SERVICE_ID = 0x37;
export const DATA_SYNC_CONFIG_ID = 0x01;
const PHONE_PACKAGE = 'hw.sport.config';
const BAND_PACKAGE = 'in.huawei.motion';

/** Steps, kcal, exercise minutes and standing hours. */
export const GOAL_CONFIG_IDS = { steps: 900_200_006, calories: 900_200_007, exercise: 900_200_008, stand: 900_200_009 } as const;
export type GoalKind = keyof typeof GOAL_CONFIG_IDS;
const SET = 1;
/** The band keeps calories in small calories. */
const toBand = (kind: GoalKind, value: number) => (kind === 'calories' ? value * 1000 : value);
const fromBand = (kind: GoalKind, value: number) => (kind === 'calories' ? Math.round(value / 1000) : value);

/** Sets the goal, in steps, kcal, minutes or hours. The Band 10 does not answer a configAction 2 query for them (29/12). */
export function goalRequest(kind: GoalKind, value: number, now = Date.now()): Tlv {
  const data: Tlv = [
    { tag: 0x01, value: tlvValue.u32(Math.floor(now / 1000)) },
    { tag: 0x02, value: tlvValue.u32(toBand(kind, value)) },
  ];
  return [
    { tag: 0x01, value: tlvValue.string(PHONE_PACKAGE) },
    { tag: 0x02, value: tlvValue.string(BAND_PACKAGE) },
    {
      tag: 0x83,
      value: tlvValue.nested([
        {
          tag: 0x84,
          value: tlvValue.nested([
            { tag: 0x05, value: tlvValue.u32(GOAL_CONFIG_IDS[kind]) },
            { tag: 0x06, value: tlvValue.u8(SET) },
            { tag: 0x07, value: tlvValue.nested(data) },
          ]),
        },
      ]),
    },
  ];
}

export interface Goal {
  kind: GoalKind;
  /** Steps, kcal, minutes or hours. */
  value: number;
  /** Epoch milliseconds the band says it was set, when it says. */
  at?: number;
}

/** The goals in a DataSync config message from the band's motion package; [] for any other message. */
export function parseGoals(tlv: Tlv): Goal[] {
  if (getString(tlv, 0x01) !== BAND_PACKAGE) return [];
  const goals: Goal[] = [];
  for (const item of (getNested(tlv, 0x83) ?? []).filter((e) => e.tag === 0x84)) {
    const config = getNested([item], 0x84) ?? [];
    const id = getUint(config, 0x05);
    const kind = (Object.keys(GOAL_CONFIG_IDS) as GoalKind[]).find((k) => GOAL_CONFIG_IDS[k] === id);
    const data = getNested(config, 0x07) ?? [];
    const value = getUint(data, 0x02);
    if (!kind || value === undefined) continue;
    const at = getUint(data, 0x01);
    goals.push({ kind, value: fromBand(kind, value), ...(at ? { at: at * 1000 } : {}) });
  }
  return goals;
}
