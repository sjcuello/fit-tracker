// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/packets/DeviceConfig.java (HiChain) and
// service/devices/huawei/requests/GetHiChainRequest.java @ b7bbf2c3b. Classic HiChain only (no Honor PAKE).

import type { AesCipher, HashFunctions, RandomBytes } from './crypto.ts';
import { HuaweiCodecError } from './errors.ts';
import { concatBytes, getBytes, getString, tlvValue, type Tlv } from './tlv.ts';

export const HICHAIN_COMMAND_ID = 0x28;
export const HICHAIN_GROUP_ID = '7B0BC0CBCE474F6C238D9661C63400B797B166EA7849B3A370FC73A9A236E989';

const FIRST_AUTH_TIMEOUT_MS = 30_000; // the user confirms on the band
const AUTH_TIMEOUT_MS = 5_000;
const RESULT_OK = Uint8Array.of(0, 0, 0, 0);
const utf8 = (s: string) => new TextEncoder().encode(s);

/** Sends one HiChain request (service 0x01, command 0x28, sliced, unencrypted) and returns the response TLV. */
export type HiChainExchange = (tlv: Tlv, timeoutMs: number) => Promise<Tlv>;

export interface HiChainDeps {
  hashes: HashFunctions;
  cipher: AesCipher;
  randomBytes: RandomBytes;
  /** requestId source; Gadgetbridge uses System.currentTimeMillis(). */
  now?: () => number;
}

export interface HiChainRun {
  /** 1 = bind with the PIN-derived key, 2 = reconnect with the stored auth token. */
  operationCode: 1 | 2;
  /** UTF-8 bytes of the local device id (deviceUuid). */
  selfAuthId: Uint8Array;
  /** opCode 1: SHA-256 of the PIN as uppercase hex. opCode 2: the stored auth token. */
  key: Uint8Array;
}

export type HiChainResult = { operationCode: 1; authToken: Uint8Array } | { operationCode: 2; sessionKey: Uint8Array };

type Json = Record<string, unknown>;

export async function runHiChain(exchange: HiChainExchange, run: HiChainRun, deps: HiChainDeps): Promise<HiChainResult> {
  const { hashes, cipher, randomBytes } = deps;
  const { operationCode: op, selfAuthId } = run;
  const requestId = (deps.now ?? Date.now)();
  const send = async (messageId: number, payload: Json, value: Json, timeoutMs = AUTH_TIMEOUT_MS) =>
    parseResponse(await exchange(buildRequest(op, requestId, selfAuthId, messageId, payload, value), timeoutMs));

  // Step 1: our salt and seed; the band answers with its salt, id and proof of the shared key.
  const seed = randomBytes(32);
  const randSelf = randomBytes(16);
  const step1 = expectStep(
    await send(
      1,
      {
        isoSalt: toHex(randSelf),
        peerAuthId: toHex(selfAuthId),
        operationCode: op,
        seed: toHex(seed),
        peerUserType: 0x00,
        ...(op === 2 ? { pkgName: 'com.huawei.devicegroupmanage', serviceType: HICHAIN_GROUP_ID, keyLength: 0x20 } : {}),
      },
      op === 2 ? { isDeviceLevel: false } : {},
      op === 1 ? FIRST_AUTH_TIMEOUT_MS : AUTH_TIMEOUT_MS,
    ),
    1,
  );
  const randPeer = hexField(step1, 'isoSalt');
  const authIdPeer = hexField(step1, 'peerAuthId');
  const psk = await hashes.hmacSha256(run.key, seed);
  const expectedPeerToken = await hashes.hmacSha256(psk, concatBytes([randPeer, randSelf, selfAuthId, authIdPeer]));
  if (!constantTimeEqual(hexField(step1, 'token'), expectedPeerToken)) {
    throw new HuaweiCodecError('AUTH_FAILED', 'HiChain step 1: band token mismatch (wrong PIN or stored token)');
  }

  // Step 2: our proof; the band confirms with a MAC over a zero result code.
  const selfToken = await hashes.hmacSha256(psk, concatBytes([randSelf, randPeer, authIdPeer, selfAuthId]));
  const step2 = expectStep(
    await send(2, { peerAuthId: toHex(selfAuthId), token: toHex(selfToken) }, op === 2 ? { isDeviceLevel: false } : {}),
    2,
  );
  if (!constantTimeEqual(hexField(step2, 'returnCodeMac'), await hashes.hmacSha256(psk, RESULT_OK))) {
    throw new HuaweiCodecError('AUTH_FAILED', 'HiChain step 2: returnCodeMac mismatch');
  }

  const salt = concatBytes([randSelf, randPeer]);
  const sessionKey = await hashes.hkdfSha256(psk, salt, utf8('hichain_iso_session_key'), 32);

  // Step 3 (bind only): send a challenge, receive the long-term auth token encrypted under it.
  let authToken: Uint8Array | undefined;
  if (op === 1) {
    const nonce = randomBytes(12);
    const challenge = randomBytes(16);
    const encData = await gcm(() => cipher.encrypt('gcm', challenge, sessionKey, nonce, utf8('hichain_iso_exchange')));
    const step3 = expectStep(await send(3, { nonce: toHex(nonce), encData: toHex(encData) }, {}), 3);
    authToken = await gcm(() =>
      cipher.decrypt('gcm', hexField(step3, 'encAuthToken'), sessionKey, hexField(step3, 'nonce'), challenge),
    );
  }

  // Step 4: encrypted zero result. Gadgetbridge computes the message id before skipping step 3,
  // so a reconnect sends step 4 as message 3 (0x13 on the wire); kept as is.
  const nonce = randomBytes(12);
  const encResult = await gcm(() => cipher.encrypt('gcm', RESULT_OK, sessionKey, nonce, utf8('hichain_iso_result')));
  expectStep(
    await send(op === 1 ? 4 : 3, { nonce: toHex(nonce), encResult: toHex(encResult), operationCode: op }, {}),
    4,
  );

  if (authToken) return { operationCode: 1, authToken };
  return { operationCode: 2, sessionKey: await hashes.hkdfSha256(sessionKey, salt, utf8('hichain_return_key'), 32) };
}

/** Same key order as Gadgetbridge's JSONObject (insertion order). */
function buildRequest(
  op: 1 | 2,
  requestId: number,
  selfAuthId: Uint8Array,
  messageId: number,
  stepPayload: Json,
  stepValue: Json,
): Tlv {
  const selfId = new TextDecoder().decode(selfAuthId);
  const value: Json = {
    authForm: 0x00,
    payload: { version: { minVersion: '1.0.0', currentVersion: '2.0.16' }, ...stepPayload },
    groupAndModuleVersion: '2.0.1',
    message: op === 2 ? messageId | 0x10 : messageId,
    ...(op === 1
      ? {
          requestId: String(requestId),
          groupId: HICHAIN_GROUP_ID,
          groupName: 'health_group_name',
          groupOp: 2,
          groupType: 256,
          peerDeviceId: selfId,
          connDeviceId: selfId,
          appId: 'com.huawei.health',
          ownerName: '',
        }
      : {}),
    ...stepValue,
  };
  const id = new Uint8Array(8);
  new DataView(id.buffer).setBigUint64(0, BigInt(requestId));
  return [
    { tag: 0x01, value: tlvValue.string(JSON.stringify(value)) },
    { tag: 0x02, value: tlvValue.u8(op) },
    { tag: 0x03, value: id },
  ];
}

type HiChainResponse = { step: 1 | 2 | 3; payload: Json } | { step: 4; payload?: undefined };

/** DeviceConfig.HiChain.Response.parseTlv, classic path (tag 0x04) plus the bare result frame. */
function parseResponse(tlv: Tlv): HiChainResponse {
  const type = getBytes(tlv, 0x04)?.[0];
  if (type === undefined) {
    if (getBytes(tlv, 0x01)?.[0] === 0x03) return { step: 4 };
    throw new HuaweiCodecError('AUTH_UNSUPPORTED', 'HiChain response is not classic HiChain (PAKE framing?)');
  }
  if (type !== 0x00) return { step: 4 };
  let payload: Json;
  try {
    // The band NUL-terminates the JSON (observed on Band 10, 5.0.0.167).
    const value = JSON.parse((getString(tlv, 0x01) ?? '').replace(/\0+$/, '')) as Json;
    payload = value.payload as Json;
    if (typeof payload !== 'object' || payload === null) throw new Error('payload is not an object');
  } catch (cause) {
    throw new HuaweiCodecError('AUTH_FAILED', 'HiChain response JSON is malformed', { cause });
  }
  if (payload.errorCode !== undefined && payload.errorCode !== 0) {
    throw new HuaweiCodecError('AUTH_FAILED', `HiChain errorCode ${JSON.stringify(payload.errorCode)}`);
  }
  if ('isoSalt' in payload) return { step: 1, payload };
  if ('returnCodeMac' in payload) return { step: 2, payload };
  if ('encAuthToken' in payload) return { step: 3, payload };
  throw new HuaweiCodecError('AUTH_FAILED', 'HiChain response without a known step');
}

function expectStep(response: HiChainResponse, step: 1 | 2 | 3 | 4): Json {
  if (response.step !== step) {
    throw new HuaweiCodecError('AUTH_FAILED', `HiChain expected step ${step}, got ${response.step}`);
  }
  return response.payload ?? {};
}

function hexField(payload: Json, key: string): Uint8Array {
  const value = payload[key];
  if (typeof value !== 'string' || !/^(?:[0-9a-fA-F]{2})*$/.test(value)) {
    throw new HuaweiCodecError('AUTH_FAILED', `HiChain field ${key} is missing or not hex`);
  }
  return fromHex(value);
}

async function gcm(op: () => Promise<Uint8Array>): Promise<Uint8Array> {
  try {
    return await op();
  } catch (cause) {
    throw new HuaweiCodecError('AUTH_FAILED', 'HiChain AES-GCM operation failed', { cause });
  }
}

/** Uppercase, as Gadgetbridge's GB.hexdump: the PIN key is derived from this exact string. */
export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function fromHex(hex: string): Uint8Array {
  return Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}
