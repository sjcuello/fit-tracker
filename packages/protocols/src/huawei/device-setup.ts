// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/packets/DeviceConfig.java (TimeRequest, SettingRelated, AcceptAgreement,
// ConnectStatusRequest, WearStatus, SetUpDeviceStatusRequest, ReverseCapabilities), AccountRelated.java
// (SendExtendedAccountToDevice), HuaweiUtil.getTimeAndZoneId and the init queue of HuaweiSupportProvider.java
// @ b7bbf2c3b. Huawhoop FINDINGS.md: on the Band 10 this post-auth setup is what leaves the pairing screen.

import { DEVICE_CONFIG_SERVICE_ID, type AuthRequest } from './auth.ts';
import {
  hasExpandCapability,
  PRODUCT_INFO_COMMAND_ID,
  productInfoRequest,
  supportsCommand,
  type Capabilities,
} from './capabilities.ts';
import type { HuaweiLink } from './link.ts';
import { getUint, tlvValue, type Tlv } from './tlv.ts';

const ACCOUNT_SERVICE_ID = 0x1a;
const TIMEOUT_MS = 5_000;
const STATUS_OK = 100_000;

const empty = (tag: number) => ({ tag, value: new Uint8Array(0) });

export interface PhoneClock {
  /** Unix seconds. */
  now: number;
  /** Offset from UTC including DST, in minutes (Argentina: -180). */
  offsetMinutes: number;
}

/**
 * Time and zone offset. The offset goes as an hour byte (+128 when negative) and a minute byte, as in
 * Gadgetbridge; the zone id it computes is never sent.
 */
export function setTimeRequest({ now, offsetMinutes }: PhoneClock): Tlv {
  const hours = Math.trunc(Math.abs(offsetMinutes) / 60);
  const hourByte = offsetMinutes < 0 ? hours + 128 : hours;
  // Gadgetbridge: (offset / 60 % 60) as a byte, negative for negative half-hour zones.
  const minuteByte = (offsetMinutes % 60) & 0xff;
  return [
    { tag: 0x01, value: tlvValue.u32(now) },
    { tag: 0x02, value: Uint8Array.of(hourByte, minuteByte) },
  ];
}

/** No Huawei account: Gadgetbridge sends a single 0 byte in that case. */
export const extendedAccountRequest = (pairingOptimization: boolean): Tlv => [
  { tag: 0x01, value: tlvValue.u8(0) },
  ...(pairingOptimization ? [{ tag: 0x03, value: tlvValue.u8(1) }] : []),
];

export const settingRelatedRequest = (): Tlv => [1, 2, 3, 4, 5, 6].map(empty);

/** The three statements Gadgetbridge accepts, with its fixed version string and the time in ms. */
export function acceptAgreementRequest(nowMs: number): Tlv {
  const agreement = (name: string) => ({
    tag: 0x82,
    value: tlvValue.nested([
      { tag: 0x03, value: tlvValue.string(name) },
      { tag: 0x04, value: tlvValue.u8(1) },
      { tag: 0x05, value: tlvValue.string('20230508-20230508-0-0') },
      { tag: 0x06, value: tlvValue.string(String(nowMs)) },
    ]),
  });
  return [
    {
      tag: 0x81,
      value: tlvValue.nested([
        agreement('software_update_service_statement'),
        agreement('device_information_management'),
        agreement('user_license_agreement'),
      ]),
    },
  ];
}

/** Phone-side capability bits, copied from Gadgetbridge. */
export const reverseCapabilitiesRequest = (): Tlv => [
  { tag: 0x01, value: Uint8Array.of(0xfd, 0xf7, 0x33, 0xfa, 0x29, 0x37) },
];

/** Relationship 1 = main device. The band never replies. */
export const setupDeviceStatusRequest = (deviceName: string): Tlv => [
  { tag: 0x01, value: tlvValue.u8(1) },
  { tag: 0x02, value: tlvValue.string(deviceName) },
  { tag: 0x03, value: tlvValue.u8(0) },
];

export const wearStatusRequest = (): Tlv => [empty(0x01)];
export const connectStatusRequest = (): Tlv => [
  { tag: 0x01, value: tlvValue.u8(1) },
];

export type SetupStepResult =
  | { step: string; outcome: 'ok' | 'sent' | 'skipped' }
  | { step: string; outcome: 'rejected'; status: number }
  | { step: string; outcome: 'failed'; error: string };

interface Step {
  name: string;
  supported: boolean;
  request: Omit<AuthRequest, 'timeoutMs' | 'sliced'>;
  /** The band does not answer: write without waiting. */
  noReply?: boolean;
}

/**
 * Gadgetbridge's post-auth setup, limited to what leaves the band out of its pairing screen: product info, time,
 * account, settings, agreements, reverse capabilities, setup status, wear and connect status. Each step
 * runs only if the band declares it (time always, as upstream); a rejected or failed step is reported
 * and the next one still runs.
 */
export async function setupDevice(
  link: Pick<HuaweiLink, 'exchange' | 'send'>,
  caps: Capabilities,
  options: PhoneClock & { deviceName: string },
): Promise<SetupStepResult[]> {
  const expand = (n: number) => hasExpandCapability(caps.expandCapabilities, n);
  const config = (commandId: number, tlv: Tlv) => ({
    serviceId: DEVICE_CONFIG_SERVICE_ID,
    commandId,
    tlv,
  });
  const steps: Step[] = [
    // Read; Gadgetbridge's configure queue starts with it.
    {
      name: 'productInfo',
      supported: true,
      request: config(PRODUCT_INFO_COMMAND_ID, productInfoRequest()),
    },
    {
      name: 'time',
      supported: true,
      request: config(0x05, setTimeRequest(options)),
    },
    {
      name: 'extendedAccount',
      supported:
        supportsCommand(caps, ACCOUNT_SERVICE_ID, 0x05) &&
        supportsCommand(caps, ACCOUNT_SERVICE_ID, 0x06),
      request: {
        serviceId: ACCOUNT_SERVICE_ID,
        commandId: 0x05,
        tlv: extendedAccountRequest(expand(0xac)),
      },
    },
    {
      name: 'settingRelated',
      supported: supportsCommand(caps, DEVICE_CONFIG_SERVICE_ID, 0x31),
      request: config(0x31, settingRelatedRequest()),
    },
    {
      name: 'acceptAgreement',
      supported: supportsCommand(caps, DEVICE_CONFIG_SERVICE_ID, 0x30),
      request: config(0x30, acceptAgreementRequest(options.now * 1000)),
    },
    {
      name: 'reverseCapabilities',
      supported: expand(182),
      request: config(0x3f, reverseCapabilitiesRequest()),
    },
    {
      name: 'setupDeviceStatus',
      supported: expand(109),
      request: config(0x3e, setupDeviceStatusRequest(options.deviceName)),
      noReply: true,
    },
    {
      name: 'wearStatus',
      supported: expand(109),
      request: config(0x3d, wearStatusRequest()),
    },
    {
      name: 'connectStatus',
      supported: supportsCommand(caps, DEVICE_CONFIG_SERVICE_ID, 0x35),
      request: config(0x35, connectStatusRequest()),
    },
  ];

  const results: SetupStepResult[] = [];
  for (const { name, supported, request, noReply } of steps) {
    if (!supported) {
      results.push({ step: name, outcome: 'skipped' });
      continue;
    }
    try {
      if (noReply) {
        await link.send({ ...request, sliced: true });
        results.push({ step: name, outcome: 'sent' });
        continue;
      }
      const reply = await link.exchange({
        ...request,
        sliced: true,
        timeoutMs: TIMEOUT_MS,
      });
      const status = getUint(reply, 0x7f);
      results.push(
        status !== undefined && status !== STATUS_OK
          ? { step: name, outcome: 'rejected', status }
          : { step: name, outcome: 'ok' },
      );
    } catch (error) {
      results.push({
        step: name,
        outcome: 'failed',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return results;
}
