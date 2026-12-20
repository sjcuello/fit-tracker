// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Redacted vectors from our own Band 10 capture (band-s1, firmware 5.0.0.167(C00M07), BHS v0.92.10,
// 2026-12-19). Only material that cannot rebuild the PIN, the auth token or a session key is kept:
// HiChain transcripts and the PinCode response were verified locally against the port and discarded.
// No MAC, serial, BLE name or device ids.

import { hex } from './gadgetbridge-vectors.ts';

/** LinkParams response, full frame. serverNonce is a per-connection random challenge. */
export const band10LinkParamsResponse = hex(
  '5a 00 2f 00 01 01 01 01 02 02 02 00 f4 03 02 00 f4 04 02 00 00 05 12 00 01 49 11 af 4c e7 7c d0 4e 35 3e e1 6e d8 28 d5 97 07 01 04 09 01 02 0d 01 00 24 da',
);

/** SecurityNegotiation response, tags 0x01–0x04 only (later tags dropped: device-specific). */
export const band10SecurityNegotiationTags = [
  [0x01, 0x04],
  [0x02, 0x01],
  [0x03, 0x01],
  [0x04, 0x00],
] as const;

/**
 * Reply to HiChain opCode 1 step 1 while the band was still bound to Huawei Health: a step-4-shaped
 * frame naming the bound app instead of the step 1 JSON. The band then asked to factory reset.
 * Tag 0x03 (all zeros in the capture) omitted.
 */
export const band10BoundToOtherAppReply = [
  [0x01, 'com.huawei.health'],
  [0x02, 0x01],
  [0x04, 0x04],
  [0x05, 0x00],
] as const;
