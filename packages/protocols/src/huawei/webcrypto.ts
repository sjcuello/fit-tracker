// SPDX-License-Identifier: AGPL-3.0-or-later
// AesCipher over WebCrypto (Node, browsers). React Native has no WebCrypto: inject a native one there.

import type { AesCipher, AesMode } from './crypto.ts';

export function webCryptoCipher(subtle: typeof globalThis.crypto.subtle = globalThis.crypto.subtle): AesCipher {
  const run = async (op: 'encrypt' | 'decrypt', mode: AesMode, data: Uint8Array, key: Uint8Array, iv: Uint8Array) => {
    const name = mode === 'gcm' ? 'AES-GCM' : 'AES-CBC';
    const cryptoKey = await subtle.importKey('raw', copy(key), { name }, false, [op]);
    const params = mode === 'gcm' ? { name, iv: copy(iv), tagLength: 128 } : { name, iv: copy(iv) };
    return new Uint8Array(await subtle[op](params, cryptoKey, copy(data)));
  };
  return {
    encrypt: (mode, data, key, iv) => run('encrypt', mode, data, key, iv),
    decrypt: (mode, data, key, iv) => run('decrypt', mode, data, key, iv),
  };
}

// WebCrypto wants an ArrayBuffer-backed view; a copy also avoids exposing a shared buffer.
const copy = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes);
