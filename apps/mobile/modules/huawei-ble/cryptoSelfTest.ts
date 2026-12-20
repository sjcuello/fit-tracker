import { nativeCipher, nativeHashes, nativeRandomBytes } from './index';

const utf8 = (s: string) => new TextEncoder().encode(s);
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
const fill = (n: number, v: number) => new Uint8Array(n).fill(v);

/**
 * Checks the native crypto against known answers: RFC vectors for the hashes and, for AES,
 * WebCrypto outputs (the implementation packages/protocols is tested with in Node).
 * Returns the failed checks; empty means all passed.
 */
export async function cryptoSelfTest(): Promise<string[]> {
  const failures: string[] = [];
  const expect = (name: string, actual: Uint8Array, expected: string) => {
    if (hex(actual) !== expected) failures.push(`${name}: ${hex(actual)}`);
  };

  expect('SHA-256', await nativeHashes.sha256(utf8('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  expect(
    'HMAC (RFC 4231 #1)',
    await nativeHashes.hmacSha256(fill(20, 0x0b), utf8('Hi There')),
    'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
  );
  expect(
    'HKDF (RFC 5869 #1)',
    await nativeHashes.hkdfSha256(fill(22, 0x0b), fromHex('000102030405060708090a0b0c'), fromHex('f0f1f2f3f4f5f6f7f8f9'), 42),
    '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
  );

  const aes = [
    { name: 'AES-GCM IV 12 + AAD', mode: 'gcm', data: 'challenge', key: fill(32, 7), iv: fill(12, 3), aad: utf8('aad-1'), ct: '4696c26f364d30251fa97ab34c6d0eaad3641edb6c9eb6d2f8' },
    { name: 'AES-GCM IV 16', mode: 'gcm', data: 'huawei lpv2 payload', key: fill(16, 1), iv: fill(16, 2), aad: undefined, ct: '81d57a00835c5d95f900ac7b6654759548eb2be3d083d1786c049867b9f3ce4df6538e' },
    { name: 'AES-CBC', mode: 'cbc', data: 'hello band', key: fill(16, 5), iv: fill(16, 6), aad: undefined, ct: '215f0ae8304755cf1fc88d7310d7d4c1' },
  ] as const;
  for (const v of aes) {
    expect(`${v.name} cifrado`, await nativeCipher.encrypt(v.mode, utf8(v.data), v.key, v.iv, v.aad), v.ct);
    expect(`${v.name} descifrado`, await nativeCipher.decrypt(v.mode, fromHex(v.ct), v.key, v.iv, v.aad), hex(utf8(v.data)));
  }
  try {
    await nativeCipher.decrypt('gcm', fromHex(aes[0].ct), aes[0].key, aes[0].iv, utf8('aad-2'));
    failures.push('AES-GCM aceptó un AAD distinto');
  } catch {
    // Expected: the tag does not verify.
  }

  const a = nativeRandomBytes(16);
  const b = nativeRandomBytes(16);
  if (a.length !== 16 || hex(a) === hex(b)) failures.push('randomBytes');

  // hichain.ts decodes the band's JSON with TextDecoder: make sure Hermes has it.
  if (typeof TextDecoder === 'undefined') failures.push('TextDecoder no existe en este runtime');
  return failures;
}
