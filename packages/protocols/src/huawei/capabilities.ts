// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/packets/DeviceConfig.java (SupportedServices, SupportedCommands,
// ExpandCapability, ProductInfo, BatteryLevel), service/devices/huawei/requests/GetSupportedServicesRequest.java,
// GetSupportedCommandsRequest.java and devices/huawei/HuaweiState.java @ b7bbf2c3b.

import { DEVICE_CONFIG_SERVICE_ID, type AuthExchange } from './auth.ts';
import { HuaweiCodecError } from './errors.ts';
import { getBytes, getString, getUint, parseTlv, serializeTlv, type Tlv } from './tlv.ts';

const SUPPORTED_SERVICES_ID = 0x02;
const SUPPORTED_COMMANDS_ID = 0x03;
export const PRODUCT_INFO_COMMAND_ID = 0x07;
export const BATTERY_LEVEL_COMMAND_ID = 0x08;
const EXPAND_CAPABILITY_ID = 0x37;
const TIMEOUT_MS = 5_000;

export const KNOWN_SERVICES: readonly number[] = [
  0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11, 0x12, 0x13, 0x14,
  0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b, 0x1d, 0x20, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x2a, 0x2b, 0x2d, 0x2e,
  0x30, 0x32, 0x33, 0x34, 0x35,
];

/** Gadgetbridge's command table: the bitmap in each SupportedCommands response is indexed over it. */
export const COMMANDS_PER_SERVICE: ReadonlyMap<number, readonly number[]> = new Map([
  [0x01, [0x04, 0x07, 0x08, 0x09, 0x0a, 0x0d, 0x0e, 0x10, 0x11, 0x12, 0x13, 0x14, 0x1b, 0x1a, 0x1d, 0x21, 0x22, 0x23, 0x24, 0x29, 0x2a, 0x2b, 0x32, 0x2e, 0x31, 0x30, 0x35, 0x36, 0x37, 0x2f]],
  [0x02, [0x01, 0x04, 0x05, 0x06, 0x07, 0x08]],
  [0x03, [0x01, 0x03, 0x04]],
  [0x04, [0x01]],
  [0x05, [0x01]],
  [0x06, [0x01]],
  [0x07, [0x01, 0x03, 0x05, 0x07, 0x08, 0x09, 0x0a, 0x0e, 0x10, 0x13, 0x16, 0x15, 0x17, 0x18, 0x1b, 0x1c, 0x1d, 0x1e, 0x21, 0x22, 0x23, 0x24, 0x25, 0x28, 0x29, 0x06, 0x1f]],
  [0x08, [0x01, 0x02, 0x03]],
  [0x09, [0x01, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f]],
  [0x0a, [0x01, 0x09, 0x0a]],
  [0x0b, [0x01, 0x03]],
  [0x0c, [0x01]],
  [0x0d, [0x01]],
  [0x0f, [0x01, 0x03, 0x05, 0x06, 0x07, 0x08, 0x0a, 0x0b, 0x0c]],
  [0x10, [0x01]],
  [0x11, [0x01]],
  [0x12, [0x01]],
  [0x13, [0x01]],
  [0x14, [0x01]],
  [0x15, [0x01]],
  [0x16, [0x01, 0x03, 0x07]],
  [0x17, [0x01, 0x04, 0x06, 0x07, 0x0b, 0x0c, 0x10, 0x12, 0x15, 0x17]],
  [0x18, [0x01, 0x02, 0x04, 0x05, 0x06, 0x09]],
  [0x19, [0x01, 0x04]],
  [0x1a, [0x01, 0x03, 0x07, 0x05, 0x06]],
  [0x1b, [0x01, 0x0f, 0x19, 0x1a]],
  [0x1d, [0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a]],
  [0x20, [0x01, 0x02, 0x03, 0x04, 0x09, 0x0a]],
  [0x22, [0x01]],
  [0x23, [0x02, 0x0b]],
  [0x24, [0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c]],
  [0x25, [0x02, 0x04, 0x0e]],
  [0x26, [0x02, 0x03]],
  [0x27, [0x01, 0x0e]],
  [0x2a, [0x01, 0x06]],
  [0x2b, [0x12]],
  [0x2d, [0x01]],
  [0x2e, [0x01, 0x02, 0x03]],
  [0x30, [0x01]],
  [0x32, [0x01]],
  [0x33, [0x01, 0x02]],
  [0x34, [0x01]],
  [0x35, [0x03, 0x04]],
]);

export interface Capabilities {
  /** Service ids the band reports, 0x01 always first. */
  services: number[];
  commands: Map<number, number[]>;
  /** ExpandCapability bitmap, when the band supports 0x01/0x37. */
  expandCapabilities?: Uint8Array;
}

const bytes = (list: readonly number[]) => Uint8Array.from(list);

export const supportedServicesRequest = (services: readonly number[] = KNOWN_SERVICES): Tlv => [
  { tag: 0x01, value: bytes(services) },
];

export function parseSupportedServices(tlv: Tlv, requested: readonly number[] = KNOWN_SERVICES): number[] {
  const bitmap = getBytes(tlv, 0x02);
  if (!bitmap) throw new HuaweiCodecError('MALFORMED_TLV', 'SupportedServices response without tag 0x02');
  const active = [0x01]; // always supported
  bitmap.forEach((flag, i) => {
    const service = requested[i];
    if (flag === 1 && service !== undefined) active.push(service);
  });
  return active;
}

/**
 * One request per batch that fits, as GetSupportedCommandsRequest: limit sliceSize - 32, rounded down
 * to a multiple of 16, minus 4, over the inner TLV. Services without a known table are skipped.
 */
export function supportedCommandsRequests(services: readonly number[], sliceSize: number): Tlv[] {
  let maxSize = sliceSize - 32;
  maxSize = maxSize - (maxSize % 16) - 4;
  const batches: Tlv[] = [];
  let inner: Tlv = [];
  for (const service of services) {
    const commands = COMMANDS_PER_SERVICE.get(service);
    if (!commands) continue;
    const entry: Tlv = [
      { tag: 0x02, value: bytes([service]) },
      { tag: 0x03, value: bytes(commands) },
    ];
    if (serializeTlv(inner).length + commands.length + 5 > maxSize) {
      if (inner.length === 0) throw new HuaweiCodecError('VALUE_OUT_OF_RANGE', `Commands of service 0x${service.toString(16)} exceed slice size`);
      batches.push(wrapCommands(inner));
      inner = [];
    }
    inner = [...inner, ...entry];
  }
  if (inner.length > 0) batches.push(wrapCommands(inner));
  return batches;
}

const wrapCommands = (inner: Tlv): Tlv => [{ tag: 0x81, value: serializeTlv(inner) }];

export function parseSupportedCommands(tlv: Tlv): Map<number, number[]> {
  const container = getBytes(tlv, 0x81);
  if (!container) throw new HuaweiCodecError('MALFORMED_TLV', 'SupportedCommands response without container 0x81');
  const result = new Map<number, number[]>();
  let service: number | undefined;
  for (const { tag, value } of parseTlv(container)) {
    if (tag === 0x02) {
      service = value[0];
    } else if (tag === 0x04) {
      if (service === undefined) throw new HuaweiCodecError('MALFORMED_TLV', 'Command bitmap before its service');
      const table = COMMANDS_PER_SERVICE.get(service) ?? [];
      if (value.length > table.length) {
        throw new HuaweiCodecError('VALUE_OUT_OF_RANGE', `Command bitmap of service 0x${service.toString(16)} longer than its table`);
      }
      result.set(service, table.filter((_, i) => value[i] === 1));
    } else {
      throw new HuaweiCodecError('MALFORMED_TLV', `Unknown tag 0x${tag.toString(16)} in SupportedCommands`);
    }
  }
  if (result.size === 0) throw new HuaweiCodecError('MALFORMED_TLV', 'SupportedCommands response is empty');
  return result;
}

export const expandCapabilityRequest = (): Tlv => [{ tag: 0x01, value: new Uint8Array(0) }];

/** HuaweiState.supportsExpandCapability: bit (n % 8) of byte (n / 8). */
export function hasExpandCapability(bitmap: Uint8Array | undefined, n: number): boolean {
  if (!bitmap || n < 0 || n >= bitmap.length * 8) return false;
  return (bitmap[Math.floor(n / 8)]! & (1 << n % 8)) !== 0;
}

export const supportsCommand = (caps: Pick<Capabilities, 'commands'>, service: number, command: number): boolean =>
  caps.commands.get(service)?.includes(command) ?? false;

const PRODUCT_INFO_TAGS = [0x01, 0x02, 0x07, 0x09, 0x0a, 0x11, 0x12, 0x16, 0x1a, 0x1d, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23];
export const productInfoRequest = (): Tlv => PRODUCT_INFO_TAGS.map((tag) => ({ tag, value: new Uint8Array(0) }));

export interface ProductInfo {
  hardwareVersion?: string;
  softwareVersion?: string;
  /** Real device identifier: never log it. */
  serialNumber?: string;
  productModel?: string;
  packageName?: string;
  deviceName?: string;
  regionCode?: number;
}

export function parseProductInfo(tlv: Tlv): ProductInfo {
  // Values are NUL-padded on some devices (GB trims only the model; trimming NULs everywhere is harmless).
  const str = (tag: number) => getString(tlv, tag)?.replace(/\0+$/, '');
  return {
    hardwareVersion: str(0x03),
    softwareVersion: str(0x07),
    serialNumber: str(0x09),
    productModel: str(0x0a)?.trim(),
    packageName: str(0x0f),
    deviceName: str(0x11),
    regionCode: getUint(tlv, 0x14),
  };
}

export const batteryLevelRequest = (): Tlv => [{ tag: 0x01, value: new Uint8Array(0) }];

/** Band 10 omits tag 0x01 and only sends per-battery levels in 0x02. */
export function parseBatteryLevel(tlv: Tlv): { level?: number; multiLevel?: Uint8Array; status?: Uint8Array } {
  return { level: getBytes(tlv, 0x01)?.[0], multiLevel: getBytes(tlv, 0x02), status: getBytes(tlv, 0x03) };
}

/** The battery percentage: the single level, or the first of the multi-level form the Band 10 sends. Anything outside 0–100 is not a percentage. */
export function batteryPercent(battery: ReturnType<typeof parseBatteryLevel>): number | undefined {
  const level = battery.level ?? battery.multiLevel?.[0];
  return level !== undefined && level <= 100 ? level : undefined;
}

/** Read-only: asks the band for its battery level. */
export async function readBatteryPercent(exchange: AuthExchange): Promise<number | undefined> {
  const answer = await exchange({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId: BATTERY_LEVEL_COMMAND_ID, tlv: batteryLevelRequest(), sliced: true, timeoutMs: TIMEOUT_MS });
  return batteryPercent(parseBatteryLevel(answer));
}

/** Read-only chain: services → commands (batched) → expand capabilities when 0x01/0x37 is supported. */
export async function discoverCapabilities(exchange: AuthExchange, sliceSize: number): Promise<Capabilities> {
  const request = (commandId: number, tlv: Tlv) =>
    exchange({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId, tlv, sliced: true, timeoutMs: TIMEOUT_MS });

  const services = parseSupportedServices(await request(SUPPORTED_SERVICES_ID, supportedServicesRequest()));
  const commands = new Map<number, number[]>();
  for (const batch of supportedCommandsRequests(services, sliceSize)) {
    for (const [service, list] of parseSupportedCommands(await request(SUPPORTED_COMMANDS_ID, batch))) {
      commands.set(service, list);
    }
  }
  const caps: Capabilities = { services, commands };
  if (supportsCommand(caps, DEVICE_CONFIG_SERVICE_ID, EXPAND_CAPABILITY_ID)) {
    const bitmap = getBytes(await request(EXPAND_CAPABILITY_ID, expandCapabilityRequest()), 0x01);
    if (bitmap) caps.expandCapabilities = bitmap;
  }
  return caps;
}
