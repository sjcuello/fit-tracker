// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/packets/DeviceConfig.java (LinkParams, SecurityNegotiation,
// PinCode), devices/huawei/HuaweiCrypto.java (decryptPinCode) and
// service/devices/huawei/HuaweiSupportProvider.java (initializeDevice*) @ b7bbf2c3b.

import type { AesCipher, CryptoSession, HashFunctions, RandomBytes } from './crypto.ts';
import { defaultRandomBytes } from './crypto.ts';
import { HuaweiCodecError } from './errors.ts';
import { HICHAIN_COMMAND_ID, runHiChain, toHex, type HiChainDeps } from './hichain.ts';
import { getBytes, getUint, tlvValue, type Tlv } from './tlv.ts';

export const DEVICE_CONFIG_SERVICE_ID = 0x01;
const LINK_PARAMS_ID = 0x01;
const SECURITY_NEGOTIATION_ID = 0x33;
const PIN_CODE_ID = 0x2c;
const AUTH_TYPE_HICHAIN = 0x0186a0;
const AUTH_TIMEOUT_MS = 5_000;

const DIGEST_SECRET_V1 = Uint8Array.of(0x70, 0xfb, 0x6c, 0x24, 0x03, 0x5f, 0xdb, 0x55, 0x2f, 0x38, 0x89, 0x8a, 0xee, 0xde, 0x3f, 0x69);
const DIGEST_SECRET_V2 = Uint8Array.of(0x93, 0xac, 0xde, 0xf7, 0x6a, 0xcb, 0x09, 0x85, 0x7d, 0xbf, 0xe5, 0x26, 0x1a, 0xab, 0xcd, 0x78);
const DIGEST_SECRET_V3 = Uint8Array.of(0x9c, 0x27, 0x63, 0xa9, 0xcc, 0xe1, 0x34, 0x76, 0x6d, 0xe3, 0xff, 0x61, 0x18, 0x20, 0x05, 0x53);

/** One unencrypted request/response with the band. Implemented by each platform's BLE transport (ADR 0003). */
export interface AuthRequest {
  serviceId: number;
  commandId: number;
  tlv: Tlv;
  /** LinkParams goes unsliced; every other auth message is sliced. */
  sliced: boolean;
  timeoutMs: number;
  /** After authentication requests go encrypted unless this is false (e.g. 0x2C/0x04 with noEncrypt). */
  encrypt?: boolean;
}
export type AuthExchange = (request: AuthRequest) => Promise<Tlv>;

export interface LinkParams {
  protocolVersion: number;
  sliceSize: number;
  mtu: number;
  interval: number;
  authVersion: number;
  serverNonce: Uint8Array;
  deviceSupportType: number;
  authAlgo: number;
  bondState: number;
  encryptMethod: number;
}

export const linkParamsRequest = (): Tlv => [0x01, 0x02, 0x03, 0x04].map((tag) => ({ tag, value: new Uint8Array(0) }));

/** Defaults are Gadgetbridge's for absent tags. */
export function parseLinkParams(tlv: Tlv): LinkParams {
  const nonce = getBytes(tlv, 0x05);
  if (!nonce || nonce.length < 18) {
    throw new HuaweiCodecError('AUTH_FAILED', 'LinkParams response without a server nonce (tag 0x05)');
  }
  return {
    protocolVersion: byte(tlv, 0x01) ?? 0,
    sliceSize: getUint(tlv, 0x02) ?? 0xf4,
    mtu: getUint(tlv, 0x03) ?? 0x14,
    interval: getUint(tlv, 0x04) ?? 0,
    authVersion: nonce[1]!,
    serverNonce: nonce.slice(2, 18),
    deviceSupportType: byte(tlv, 0x07) ?? 0,
    authAlgo: byte(tlv, 0x08) ?? 0,
    bondState: byte(tlv, 0x09) ?? 0,
    encryptMethod: byte(tlv, 0x0c) ?? 0,
  };
}

/** HuaweiSupportProvider.isHiChain / initializeDeviceDealHiChain. undefined: not HiChain (not ported). */
export function hiChainAuthMode(deviceSupportType: number): 2 | 4 | undefined {
  if (deviceSupportType === 0x04) return 4;
  if (deviceSupportType === 0x01 || deviceSupportType === 0x03) return 2;
  return undefined;
}

export function securityNegotiationRequest(
  authMode: 2 | 4,
  deviceUuid: Uint8Array,
  phoneModel: string,
  encryptMethod: number,
): Tlv {
  return [
    { tag: 0x01, value: tlvValue.u8(authMode) },
    { tag: 0x02, value: tlvValue.u8(0x01) },
    { tag: 0x05, value: deviceUuid },
    { tag: 0x03, value: tlvValue.u8(0x01) },
    { tag: 0x04, value: tlvValue.u8(0x00) },
    ...(authMode === 4
      ? [
          { tag: 0x06, value: new Uint8Array(0) },
          { tag: 0x07, value: tlvValue.string(phoneModel) },
        ]
      : []),
    ...(encryptMethod === 0x01 ? [{ tag: 0x0d, value: tlvValue.u8(0x01) }] : []),
  ];
}

/** DeviceConfig.SecurityNegotiation.Response.parseTlv: -1 when the band sent no auth type. */
export function parseAuthType(tlv: Tlv): number {
  let authType = -1;
  let pw = -1;
  const mode = byte(tlv, 0x01);
  if (mode === 0x01) authType = AUTH_TYPE_HICHAIN;
  if (mode === 0x04) pw = 4;
  const negotiated = byte(tlv, 0x02);
  if (negotiated !== undefined) authType = pw !== -1 ? negotiated ^ pw : negotiated;
  return byte(tlv, 0x7f) ?? authType;
}

export const isHiChainAuthType = (authType: number): boolean =>
  authType === AUTH_TYPE_HICHAIN || (authType ^ 0x01) === 0x04 || (authType ^ 0x02) === 0x04;

export const pinCodeRequest = (): Tlv => [{ tag: 0x01, value: new Uint8Array(0) }];

export async function decryptPinCode(tlv: Tlv, link: LinkParams, cipher: AesCipher): Promise<Uint8Array> {
  const message = getBytes(tlv, 0x01);
  const iv = getBytes(tlv, 0x02);
  if (!message || !iv) throw new HuaweiCodecError('AUTH_FAILED', 'PinCode response without message or IV');
  const key = link.authVersion === 1 || link.authVersion === 4 ? DIGEST_SECRET_V1 : link.authVersion === 2 ? DIGEST_SECRET_V2 : DIGEST_SECRET_V3;
  try {
    return await cipher.decrypt(link.encryptMethod === 0x01 ? 'gcm' : 'cbc', message, key, iv);
  } catch (cause) {
    throw new HuaweiCodecError('AUTH_FAILED', 'Could not decrypt the PIN code', { cause });
  }
}

/** Local device id, generated once per band and persisted (Gadgetbridge's fake ANDROID_ID). */
export const generateDeviceUuid = (randomBytes: RandomBytes = defaultRandomBytes): string => toHex(randomBytes(16));

export interface AuthOptions {
  /** From generateDeviceUuid, persisted per band. */
  deviceUuid: string;
  phoneModel: string;
  /** Stored token from a previous bind. Absent: bind with PIN (the user confirms on the band). */
  authToken?: Uint8Array;
}

export interface AuthDeps {
  hashes: HashFunctions;
  cipher: AesCipher;
  randomBytes?: RandomBytes;
  now?: () => number;
}

export interface AuthResult {
  link: LinkParams;
  /** Ready for encodeMessage/decodeMessage. */
  session: CryptoSession;
  /** Only after a bind: long-term secret, to be kept in platform secure storage, never logged. */
  newAuthToken?: Uint8Array;
}

export async function authenticate(exchange: AuthExchange, options: AuthOptions, deps: AuthDeps): Promise<AuthResult> {
  const request = (commandId: number, tlv: Tlv, sliced = true, timeoutMs = AUTH_TIMEOUT_MS) =>
    exchange({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId, tlv, sliced, timeoutMs });
  const hiChainDeps: HiChainDeps = { ...deps, randomBytes: deps.randomBytes ?? defaultRandomBytes };
  const hiChainExchange = (tlv: Tlv, timeoutMs: number) => request(HICHAIN_COMMAND_ID, tlv, true, timeoutMs);
  const selfAuthId = tlvValue.string(options.deviceUuid);

  const link = parseLinkParams(await request(LINK_PARAMS_ID, linkParamsRequest(), false));
  const authMode = hiChainAuthMode(link.deviceSupportType);
  if (authMode === undefined) {
    throw new HuaweiCodecError('AUTH_UNSUPPORTED', `deviceSupportType ${link.deviceSupportType}: only HiChain is ported`);
  }
  const negotiation = securityNegotiationRequest(authMode, selfAuthId, options.phoneModel, link.encryptMethod);
  const authType = parseAuthType(await request(SECURITY_NEGOTIATION_ID, negotiation));
  if (!isHiChainAuthType(authType)) {
    throw new HuaweiCodecError('AUTH_UNSUPPORTED', `authType ${authType}: HiChainLite and normal mode are not ported`);
  }

  let authToken = options.authToken;
  let newAuthToken: Uint8Array | undefined;
  if (!authToken) {
    const pin = await decryptPinCode(await request(PIN_CODE_ID, pinCodeRequest()), link, deps.cipher);
    const key = await deps.hashes.sha256(tlvValue.string(toHex(pin)));
    const bind = await runHiChain(hiChainExchange, { operationCode: 1, selfAuthId, key }, hiChainDeps);
    if (bind.operationCode !== 1) throw new HuaweiCodecError('AUTH_FAILED', 'HiChain bind returned no token');
    authToken = newAuthToken = bind.authToken;
  }
  const reconnect = await runHiChain(hiChainExchange, { operationCode: 2, selfAuthId, key: authToken }, hiChainDeps);
  if (reconnect.operationCode !== 2) throw new HuaweiCodecError('AUTH_FAILED', 'HiChain reconnect returned no key');

  return {
    link,
    session: {
      secretKey: reconnect.sessionKey,
      encryptMethod: link.encryptMethod,
      deviceSupportType: link.deviceSupportType,
      encryptionCounter: 0,
    },
    ...(newAuthToken ? { newAuthToken } : {}),
  };
}

const byte = (tlv: Tlv, tag: number): number | undefined => getBytes(tlv, tag)?.[0];
