// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/HuaweiPacket.java (parseData, serializeSliced,
// serializeUnsliced) @ b7bbf2c3b.
//
// Unsliced: 5A | len u16 BE | 00 | svc | cmd | payload | CRC16 BE
// Sliced:   5A | len u16 BE | slice (01 first, 02 middle, 03 last) | counter | [svc | cmd] | chunk | CRC16 BE
// len counts from the byte after it up to the end of the payload; the CRC covers 5A..payload.

import { crc16Xmodem } from './crc16.ts';
import { HuaweiCodecError } from './errors.ts';
import { concatBytes } from './tlv.ts';

export interface Message {
  serviceId: number;
  commandId: number;
  /** Bytes after service and command id: a TLV, or raw file-transfer data. */
  payload: Uint8Array;
}

export type ReassemblyResult = { ok: true; message: Message } | { ok: false; error: HuaweiCodecError };

const MAGIC = 0x5a;
const SLICE_FIRST = 0x01;
const SLICE_MIDDLE = 0x02;
const SLICE_LAST = 0x03;
const CRC_LENGTH = 2;
const DEFAULT_SLICE_SIZE = 0xf4; // LinkParams tag 0x02 default
const DEFAULT_MAX_MESSAGE_SIZE = 1 << 20;

export function serializeFrames(
  message: Message,
  { sliceSize = DEFAULT_SLICE_SIZE, sliced = true }: { sliceSize?: number; sliced?: boolean } = {},
): Uint8Array[] {
  const headerLength = 5; // magic + length + slice + counter
  const maxBodySize = sliceSize - headerLength - CRC_LENGTH;
  if (maxBodySize < 3) throw new HuaweiCodecError('VALUE_OUT_OF_RANGE', `Slice size too small: ${sliceSize}`);
  const packetCount = Math.ceil((message.payload.length + 2) / maxBodySize);
  if (!sliced || packetCount <= 1) return [serializeUnsliced(message)];

  const frames: Uint8Array[] = [];
  let position = 0;
  for (let i = 0; i < packetCount; i++) {
    const remaining = message.payload.length - position;
    const packetSize = Math.min(sliceSize, remaining + headerLength + CRC_LENGTH);
    let contentSize = packetSize - headerLength - CRC_LENGTH;
    const slice = i === 0 ? SLICE_FIRST : i === packetCount - 1 ? SLICE_LAST : SLICE_MIDDLE;
    const header = [MAGIC, ...u16(packetSize - headerLength), slice, i & 0xff];
    if (slice === SLICE_FIRST) {
      header.push(message.serviceId, message.commandId);
      contentSize -= 2;
    }
    const chunk = message.payload.subarray(position, position + contentSize);
    position += contentSize;
    frames.push(withCrc(concatBytes([Uint8Array.from(header), chunk])));
  }
  return frames;
}

function serializeUnsliced({ serviceId, commandId, payload }: Message): Uint8Array {
  const header = Uint8Array.of(MAGIC, ...u16(payload.length + 3), 0x00, serviceId, commandId);
  return withCrc(concatBytes([header, payload]));
}

/**
 * Turns BLE notification chunks into messages: buffers partial frames, splits several frames
 * in one chunk and joins slices. One bad frame yields an error result without losing the
 * valid messages around it.
 */
export class FrameReassembler {
  #buffer: Uint8Array = new Uint8Array(0);
  #slices: Uint8Array | null = null;
  readonly #maxMessageSize: number;

  public constructor({ maxMessageSize = DEFAULT_MAX_MESSAGE_SIZE }: { maxMessageSize?: number } = {}) {
    this.#maxMessageSize = maxMessageSize;
  }

  public push(chunk: Uint8Array): ReassemblyResult[] {
    this.#buffer = concatBytes([this.#buffer, chunk]);
    const results: ReassemblyResult[] = [];
    while (this.#buffer.length > 0) {
      const buf = this.#buffer;
      if (buf[0] !== MAGIC) {
        // No resync point is known inside the stream: drop it, as upstream does.
        this.reset();
        results.push(fail('BAD_MAGIC', `Magic mismatch: 0x${(buf[0] as number).toString(16)} != 0x5a`));
        break;
      }
      if (buf.length < 3) break;
      const declared = ((buf[1] as number) << 8) | (buf[2] as number);
      const frameLength = 3 + declared + CRC_LENGTH;
      if (declared < 1 || declared > 0x7fff || frameLength > this.#maxMessageSize) {
        this.reset();
        results.push(fail('BAD_LENGTH', `Invalid frame length ${declared}`));
        break;
      }
      if (buf.length < frameLength) break;

      const frame = buf.subarray(0, frameLength);
      this.#buffer = buf.slice(frameLength);
      const result = this.#acceptFrame(frame);
      if (result) results.push(result);
    }
    return results;
  }

  public reset(): void {
    this.#buffer = new Uint8Array(0);
    this.#slices = null;
  }

  #acceptFrame(frame: Uint8Array): ReassemblyResult | null {
    const crcOffset = frame.length - CRC_LENGTH;
    const expected = ((frame[crcOffset] as number) << 8) | (frame[crcOffset + 1] as number);
    const actual = crc16Xmodem(frame.subarray(0, crcOffset));
    if (actual !== expected) {
      return fail('BAD_CHECKSUM', `Checksum mismatch: 0x${actual.toString(16)} != 0x${expected.toString(16)}`);
    }

    const slice = frame[3];
    if (slice !== SLICE_FIRST && slice !== SLICE_MIDDLE && slice !== SLICE_LAST) {
      return toMessage(frame.subarray(4, crcOffset));
    }

    const chunk = frame.subarray(5, crcOffset); // skips the slice counter
    if (slice === SLICE_FIRST) {
      this.#slices = chunk.slice();
    } else if (this.#slices === null) {
      return fail('SLICE_OUT_OF_ORDER', `Slice 0x0${slice} without a preceding first slice`);
    } else {
      this.#slices = concatBytes([this.#slices, chunk]);
    }
    if (this.#slices.length > this.#maxMessageSize) {
      this.#slices = null;
      return fail('MESSAGE_TOO_LARGE', `Sliced message exceeds ${this.#maxMessageSize} bytes`);
    }
    if (slice !== SLICE_LAST) return null;
    const body = this.#slices;
    this.#slices = null;
    return toMessage(body);
  }
}

// File transfer chunks carry raw bytes, not a TLV (HuaweiPacket.parseData).
const RAW_PAYLOAD_COMMANDS = new Set([0x0a05, 0x2806, 0x2c05, 0x1c05]);

export function hasRawPayload({ serviceId, commandId }: Pick<Message, 'serviceId' | 'commandId'>): boolean {
  return RAW_PAYLOAD_COMMANDS.has((serviceId << 8) | commandId);
}

function toMessage(body: Uint8Array): ReassemblyResult {
  if (body.length < 2) return fail('BAD_LENGTH', 'Frame without service and command id');
  return { ok: true, message: { serviceId: body[0] as number, commandId: body[1] as number, payload: body.slice(2) } };
}

function withCrc(frame: Uint8Array): Uint8Array {
  return concatBytes([frame, Uint8Array.from(u16(crc16Xmodem(frame)))]);
}

function u16(value: number): [number, number] {
  return [(value >> 8) & 0xff, value & 0xff];
}

function fail(code: HuaweiCodecError['code'], message: string): ReassemblyResult {
  return { ok: false, error: new HuaweiCodecError(code, message) };
}
