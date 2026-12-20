// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/HuaweiCrypto.java, HuaweiTLV.java (encrypt/decrypt)
// and util/CryptoUtils.java @ b7bbf2c3b.

import { HuaweiCodecError } from './errors.ts';
import { getBool, getBytes, parseTlv, tlvValue, type Tlv, type TlvEntry } from './tlv.ts';

export type AesMode = 'gcm' | 'cbc';

/**
 * Audited AES primitives, injected per platform: WebCrypto in Node (webCryptoCipher),
 * a native module in React Native. GCM uses a 128-bit tag appended to the ciphertext;
 * CBC uses PKCS#7 padding (Java's "PKCS5Padding" for 16-byte blocks).
 */
export interface AesCipher {
  /** aad: GCM additional authenticated data (HiChain); ignored by CBC. */
  encrypt(mode: AesMode, data: Uint8Array, key: Uint8Array, iv: Uint8Array, aad?: Uint8Array): Promise<Uint8Array>;
  decrypt(mode: AesMode, data: Uint8Array, key: Uint8Array, iv: Uint8Array, aad?: Uint8Array): Promise<Uint8Array>;
}

export type RandomBytes = (length: number) => Uint8Array;

/** Audited hash primitives, injected per platform like AesCipher. HKDF is RFC 5869. */
export interface HashFunctions {
  sha256(data: Uint8Array): Promise<Uint8Array>;
  hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array>;
  hkdfSha256(ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array>;
}

/** Mutable per-connection crypto state. encryptionCounter advances on every encrypted send. */
export interface CryptoSession {
  secretKey: Uint8Array;
  /** LinkParams tag 0x0C. */
  encryptMethod: number;
  /** LinkParams tag 0x07. */
  deviceSupportType: number;
  encryptionCounter: number;
}

const TAG_ENCRYPTED = 0x7c;
const TAG_IV = 0x7d;
const TAG_CIPHERTEXT = 0x7e;
const COUNTER_MAX = 0xffffffff;

export const defaultRandomBytes: RandomBytes = (length) => globalThis.crypto.getRandomValues(new Uint8Array(length));

export function aesMode(session: Pick<CryptoSession, 'encryptMethod' | 'deviceSupportType'>): AesMode {
  return session.encryptMethod === 0x01 || session.deviceSupportType === 0x04 ? 'gcm' : 'cbc';
}

/**
 * deviceSupportType 4: 16 random bytes. Otherwise 12 random bytes + u32 BE counter (counter + 1,
 * back to 1 after 0xFFFFFFFF). Gadgetbridge intends the same wrap but its int literal makes it
 * wrap to 0; unreachable in practice (4 billion messages).
 */
export function nextIv(session: CryptoSession, randomBytes: RandomBytes = defaultRandomBytes): Uint8Array {
  if (session.deviceSupportType === 0x04) return randomBytes(16);
  session.encryptionCounter = session.encryptionCounter >= COUNTER_MAX ? 1 : session.encryptionCounter + 1;
  const iv = new Uint8Array(16);
  iv.set(randomBytes(12).subarray(0, 12));
  new DataView(iv.buffer).setUint32(12, session.encryptionCounter);
  return iv;
}

/** Wraps an already-serialized plaintext payload as {0x7C: 1, 0x7D: iv, 0x7E: ciphertext}. */
export async function encryptPayload(
  plaintext: Uint8Array,
  session: CryptoSession,
  cipher: AesCipher,
  iv: Uint8Array,
): Promise<TlvEntry[]> {
  const ciphertext = await runCipher(() => cipher.encrypt(aesMode(session), plaintext, session.secretKey, iv));
  return [
    { tag: TAG_ENCRYPTED, value: tlvValue.u8(0x01) },
    { tag: TAG_IV, value: iv },
    { tag: TAG_CIPHERTEXT, value: ciphertext },
  ];
}

/** Decrypts the TLV when it carries 0x7C = 1; otherwise returns it unchanged. */
export async function decryptIfEncrypted(
  tlv: Tlv,
  session: CryptoSession | undefined,
  cipher: AesCipher | undefined,
): Promise<{ tlv: Tlv; encrypted: boolean }> {
  if (getBool(tlv, TAG_ENCRYPTED) !== true) return { tlv, encrypted: false };
  return { tlv: parseTlv(await decryptRaw(tlv, session, cipher)), encrypted: true };
}

/** Plaintext of an encrypted TLV (0x7C/0x7D/0x7E). File chunks carry raw bytes inside, not a TLV. */
export async function decryptRaw(tlv: Tlv, session: CryptoSession | undefined, cipher: AesCipher | undefined): Promise<Uint8Array> {
  if (!session || !cipher) {
    throw new HuaweiCodecError('MISSING_KEY', 'Encrypted payload received without an established session key');
  }
  const iv = getBytes(tlv, TAG_IV);
  const ciphertext = getBytes(tlv, TAG_CIPHERTEXT);
  if (!iv || !ciphertext) throw new HuaweiCodecError('MALFORMED_TLV', 'Encrypted payload without IV or ciphertext');
  return runCipher(() => cipher.decrypt(aesMode(session), ciphertext, session.secretKey, iv));
}

async function runCipher(op: () => Promise<Uint8Array>): Promise<Uint8Array> {
  try {
    return await op();
  } catch (cause) {
    throw new HuaweiCodecError('CRYPTO', 'AES operation failed', { cause });
  }
}
