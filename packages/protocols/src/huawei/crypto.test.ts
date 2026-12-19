// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ZERO_IV, ZERO_KEY, hex, tlvCbcCiphertext } from './__fixtures__/gadgetbridge-vectors.ts';
import {
  HuaweiCodecError,
  decryptIfEncrypted,
  encryptPayload,
  nextIv,
  parseTlv,
  serializeTlv,
  webCryptoCipher,
  type CryptoSession,
} from './index.ts';

const cipher = webCryptoCipher();
const codecError = (code: string) => (error: unknown) => error instanceof HuaweiCodecError && error.code === code;
const session = (overrides: Partial<CryptoSession> = {}): CryptoSession => ({
  secretKey: ZERO_KEY,
  encryptMethod: 0,
  deviceSupportType: 0,
  encryptionCounter: 0,
  ...overrides,
});
const zeros = (length: number) => new Uint8Array(length);

describe('payload encryption', () => {
  it('matches the Gadgetbridge AES-CBC vector (TestHuaweiTLV.testEncrypt)', async () => {
    const wrapped = await encryptPayload(hex('01 02 ca fe'), session(), cipher, ZERO_IV);
    assert.deepEqual(wrapped, [
      { tag: 0x7c, value: hex('01') },
      { tag: 0x7d, value: ZERO_IV },
      { tag: 0x7e, value: tlvCbcCiphertext },
    ]);
  });

  it('decrypts the Gadgetbridge AES-CBC vector (TestHuaweiTLV.testDecrypt)', async () => {
    const encrypted = [
      { tag: 0x7c, value: hex('01') },
      { tag: 0x7d, value: ZERO_IV },
      { tag: 0x7e, value: tlvCbcCiphertext },
    ];
    assert.deepEqual(await decryptIfEncrypted(encrypted, session(), cipher), {
      tlv: [{ tag: 1, value: hex('ca fe') }],
      encrypted: true,
    });
  });

  // ponytail: Gadgetbridge has no AES-GCM vector; roundtrip only until a redacted capture
  // from our Band 10 provides a real one (Phase 0, step 7).
  it('roundtrips AES-GCM (encryptMethod 1 and deviceSupportType 4)', async () => {
    for (const gcm of [session({ encryptMethod: 1 }), session({ deviceSupportType: 4 })]) {
      const key = Uint8Array.from({ length: 16 }, (_, i) => i);
      const s = { ...gcm, secretKey: key };
      const iv = nextIv(s);
      const plaintext = serializeTlv([{ tag: 1, value: hex('ca fe') }]);
      const wrapped = await encryptPayload(plaintext, s, cipher, iv);
      assert.equal(wrapped[2]?.value.length, plaintext.length + 16); // 128-bit tag appended
      const { tlv, encrypted } = await decryptIfEncrypted(parseTlv(serializeTlv(wrapped)), s, cipher);
      assert.equal(encrypted, true);
      assert.deepEqual(tlv, [{ tag: 1, value: hex('ca fe') }]);
    }
  });

  it('rejects a tampered AES-GCM ciphertext', async () => {
    const s = session({ encryptMethod: 1 });
    const wrapped = await encryptPayload(hex('01 02 ca fe'), s, cipher, nextIv(s));
    const ciphertext = wrapped[2]!.value.slice();
    ciphertext[0]! ^= 0x01;
    const tampered = [wrapped[0]!, wrapped[1]!, { tag: 0x7e, value: ciphertext }];
    await assert.rejects(decryptIfEncrypted(tampered, s, cipher), codecError('CRYPTO'));
  });

  it('leaves unencrypted TLVs untouched and refuses encrypted ones without a key', async () => {
    const plain = [{ tag: 1, value: hex('05') }];
    assert.deepEqual(await decryptIfEncrypted(plain, undefined, undefined), { tlv: plain, encrypted: false });
    const encrypted = [{ tag: 0x7c, value: hex('01') }, { tag: 0x7d, value: ZERO_IV }, { tag: 0x7e, value: tlvCbcCiphertext }];
    await assert.rejects(decryptIfEncrypted(encrypted, undefined, undefined), codecError('MISSING_KEY'));
    await assert.rejects(decryptIfEncrypted(encrypted.slice(0, 2), session(), cipher), codecError('MALFORMED_TLV'));
  });
});

describe('IV generation', () => {
  it('uses 12 random bytes plus an incrementing u32 BE counter', () => {
    const s = session({ encryptionCounter: 41 });
    const iv = nextIv(s, zeros);
    assert.deepEqual(iv, hex('00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 2a'));
    assert.equal(s.encryptionCounter, 42);
  });

  it('wraps the counter from 0xFFFFFFFF back to 1', () => {
    const s = session({ encryptionCounter: 0xffffffff });
    assert.deepEqual(nextIv(s, zeros).subarray(12), hex('00 00 00 01'));
    assert.equal(s.encryptionCounter, 1);
  });

  it('uses 16 random bytes and leaves the counter alone when deviceSupportType is 4', () => {
    const s = session({ deviceSupportType: 4, encryptionCounter: 5 });
    assert.deepEqual(nextIv(s, (n) => new Uint8Array(n).fill(0xab)), new Uint8Array(16).fill(0xab));
    assert.equal(s.encryptionCounter, 5);
  });

  it('produces different IVs with the default random source', () => {
    const s = session();
    assert.notDeepEqual(nextIv(s).subarray(0, 12), nextIv(s).subarray(0, 12));
  });
});
