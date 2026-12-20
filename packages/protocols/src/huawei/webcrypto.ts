// SPDX-License-Identifier: AGPL-3.0-or-later
// AesCipher over WebCrypto (Node, browsers). React Native has no WebCrypto: inject a native one there.

import type { AesCipher, AesMode, HashFunctions } from './crypto.ts';

export function webCryptoCipher(subtle: typeof globalThis.crypto.subtle = globalThis.crypto.subtle): AesCipher {
  const run = async (
    op: 'encrypt' | 'decrypt',
    mode: AesMode,
    data: Uint8Array,
    key: Uint8Array,
    iv: Uint8Array,
    aad?: Uint8Array,
  ) => {
    const name = mode === 'gcm' ? 'AES-GCM' : 'AES-CBC';
    const cryptoKey = await subtle.importKey('raw', copy(key), { name }, false, [op]);
    const params =
      mode === 'gcm'
        ? { name, iv: copy(iv), tagLength: 128, ...(aad ? { additionalData: copy(aad) } : {}) }
        : { name, iv: copy(iv) };
    return new Uint8Array(await subtle[op](params, cryptoKey, copy(data)));
  };
  return {
    encrypt: (mode, data, key, iv, aad) => run('encrypt', mode, data, key, iv, aad),
    decrypt: (mode, data, key, iv, aad) => run('decrypt', mode, data, key, iv, aad),
  };
}

/** SHA-256 / HMAC-SHA256 / HKDF-SHA256 over WebCrypto. */
export function webCryptoHashes(subtle: typeof globalThis.crypto.subtle = globalThis.crypto.subtle): HashFunctions {
  return {
    sha256: async (data) => new Uint8Array(await subtle.digest('SHA-256', copy(data))),
    hmacSha256: async (key, data) => {
      const k = await subtle.importKey('raw', copy(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      return new Uint8Array(await subtle.sign('HMAC', k, copy(data)));
    },
    hkdfSha256: async (ikm, salt, info, length) => {
      const k = await subtle.importKey('raw', copy(ikm), 'HKDF', false, ['deriveBits']);
      const params = { name: 'HKDF', hash: 'SHA-256', salt: copy(salt), info: copy(info) };
      return new Uint8Array(await subtle.deriveBits(params, k, length * 8));
    },
  };
}

// WebCrypto wants an ArrayBuffer-backed view; a copy also avoids exposing a shared buffer.
const copy = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes);
