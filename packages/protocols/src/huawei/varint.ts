// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/HuaweiTLV.java (class VarInt) @ b7bbf2c3b.
// Huawei VarInt: 7 bits per byte, most significant group first, 0x80 = continuation.

import { HuaweiCodecError } from './errors.ts';

// TLV lengths never exceed a frame (u16); 4 bytes (28 bits) is far above that and keeps
// the value inside a safe 32-bit range. Gadgetbridge has no limit and wraps silently.
const MAX_VARINT_BYTES = 4;

export function encodeVarInt(value: number): Uint8Array {
  if (!Number.isInteger(value) || value < 0 || value >= 2 ** (7 * MAX_VARINT_BYTES)) {
    throw new HuaweiCodecError('VALUE_OUT_OF_RANGE', `VarInt out of range: ${value}`);
  }
  const bytes = [value & 0x7f];
  for (let rest = value >>> 7; rest !== 0; rest >>>= 7) bytes.unshift((rest & 0x7f) | 0x80);
  return Uint8Array.from(bytes);
}

/** Size is the number of bytes actually consumed (Gadgetbridge re-encodes to measure it). */
export function decodeVarInt(buf: Uint8Array, offset: number): { value: number; size: number } {
  let value = 0;
  for (let i = 0; i < MAX_VARINT_BYTES; i++) {
    const byte = buf[offset + i];
    if (byte === undefined) throw new HuaweiCodecError('MALFORMED_VARINT', 'Truncated VarInt');
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) return { value, size: i + 1 };
  }
  throw new HuaweiCodecError('MALFORMED_VARINT', `VarInt longer than ${MAX_VARINT_BYTES} bytes`);
}
