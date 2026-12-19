// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/HuaweiTLV.java @ b7bbf2c3b.

import { HuaweiCodecError } from './errors.ts';
import { decodeVarInt, encodeVarInt } from './varint.ts';

export interface TlvEntry {
  readonly tag: number;
  readonly value: Uint8Array;
}

/** Ordered entries; tags may repeat (Gadgetbridge semantics). */
export type Tlv = readonly TlvEntry[];

export function parseTlv(buf: Uint8Array, offset = 0, length = buf.length - offset): TlvEntry[] {
  if (offset < 0 || length < 0 || offset + length > buf.length) {
    throw new HuaweiCodecError('MALFORMED_TLV', `TLV range ${offset}+${length} exceeds buffer ${buf.length}`);
  }
  const end = offset + length;
  const bounded = buf.subarray(0, end); // VarInt reads must not run past the declared length
  const entries: TlvEntry[] = [];
  let pos = offset;
  while (pos < end) {
    const tag = bounded[pos] as number;
    pos += 1;
    // Encrypted payloads may carry a stray trailing null byte: ignored, as upstream does.
    if (pos === end && tag === 0) break;
    const { value: size, size: varIntSize } = decodeVarInt(bounded, pos);
    pos += varIntSize;
    if (size > end - pos) {
      throw new HuaweiCodecError('MALFORMED_TLV', `TLV tag 0x${tag.toString(16)} size ${size} exceeds remaining ${end - pos}`);
    }
    entries.push({ tag, value: bounded.slice(pos, pos + size) });
    pos += size;
  }
  return entries;
}

export function serializeTlv(tlv: Tlv): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const { tag, value } of tlv) {
    if (!Number.isInteger(tag) || tag < 0 || tag > 0xff) {
      throw new HuaweiCodecError('VALUE_OUT_OF_RANGE', `TLV tag out of range: ${tag}`);
    }
    parts.push(Uint8Array.of(tag), encodeVarInt(value.length), value);
  }
  return concatBytes(parts);
}

/** Value encoders matching HuaweiTLV.put(...) overloads (big-endian integers). */
export const tlvValue = {
  bool: (v: boolean): Uint8Array => Uint8Array.of(v ? 1 : 0),
  u8: (v: number): Uint8Array => Uint8Array.of(v & 0xff),
  u16: (v: number): Uint8Array => bigEndian(v, 2),
  u32: (v: number): Uint8Array => bigEndian(v, 4),
  string: (v: string): Uint8Array => new TextEncoder().encode(v),
  nested: (v: Tlv): Uint8Array => serializeTlv(v),
};

/** First value for the tag, or undefined when absent (absent is never coerced to 0). */
export function getBytes(tlv: Tlv, tag: number): Uint8Array | undefined {
  return tlv.find((entry) => entry.tag === tag)?.value;
}

export function getBool(tlv: Tlv, tag: number): boolean | undefined {
  const value = getBytes(tlv, tag);
  return value === undefined ? undefined : value[0] === 1;
}

/** Unsigned big-endian integer of 1–4 bytes, like HuaweiTLV.getAsInteger(tag, def). */
export function getUint(tlv: Tlv, tag: number): number | undefined {
  const value = getBytes(tlv, tag);
  if (value === undefined) return undefined;
  if (value.length === 0 || value.length > 4) {
    throw new HuaweiCodecError('VALUE_OUT_OF_RANGE', `Tag 0x${tag.toString(16)} has ${value.length} bytes, expected 1-4`);
  }
  return value.reduce((acc, byte) => acc * 256 + byte, 0);
}

export function getString(tlv: Tlv, tag: number): string | undefined {
  const value = getBytes(tlv, tag);
  return value === undefined ? undefined : new TextDecoder().decode(value);
}

export function getNested(tlv: Tlv, tag: number): TlvEntry[] | undefined {
  const value = getBytes(tlv, tag);
  return value === undefined ? undefined : parseTlv(value);
}

export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function bigEndian(value: number, bytes: 2 | 4): Uint8Array {
  const out = new Uint8Array(bytes);
  const view = new DataView(out.buffer);
  if (bytes === 2) view.setUint16(0, value & 0xffff);
  else view.setUint32(0, value >>> 0);
  return out;
}
