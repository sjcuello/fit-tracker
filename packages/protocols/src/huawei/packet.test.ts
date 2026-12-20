// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ZERO_IV,
  ZERO_KEY,
  encryptedUnsliced,
  findPhoneEncrypted,
  hex,
  unencryptedFrames,
  unencryptedSliced,
  unencryptedUnsliced,
  unknownEncrypted,
  unknownUnencrypted,
} from './__fixtures__/gadgetbridge-vectors.ts';
import {
  FrameReassembler,
  crc16Xmodem,
  decodeMessage,
  encodeMessage,
  encryptPayload,
  serializeFrames,
  serializeTlv,
  tlvValue,
  webCryptoCipher,
  type CryptoSession,
  type Message,
  type ReassemblyResult,
} from './index.ts';

const cipher = webCryptoCipher();
const zeroSession = (): CryptoSession => ({ secretKey: ZERO_KEY, encryptMethod: 0, deviceSupportType: 0, encryptionCounter: 0 });
const u32Tlv = serializeTlv([{ tag: 3, value: tlvValue.u32(0x05060708) }]);

const messages = (results: ReassemblyResult[]): Message[] =>
  results.map((r) => {
    assert.ok(r.ok, r.ok ? '' : r.error.message);
    return r.message;
  });
const errorCodes = (results: ReassemblyResult[]): string[] => results.flatMap((r) => (r.ok ? [] : [r.error.code]));
const decodeOne = (frame: Uint8Array): Message => {
  const [message] = messages(new FrameReassembler().push(frame));
  assert.ok(message);
  return message;
};

describe('serialization (Gadgetbridge TestHuaweiPacket)', () => {
  it('serializes an unencrypted unsliced frame', () => {
    assert.deepEqual(serializeFrames({ serviceId: 1, commandId: 2, payload: u32Tlv }, { sliced: false }), [unencryptedUnsliced]);
  });

  it('serializes an encrypted unsliced frame', async () => {
    const payload = serializeTlv(await encryptPayload(u32Tlv, zeroSession(), cipher, ZERO_IV));
    assert.deepEqual(serializeFrames({ serviceId: 1, commandId: 2, payload }, { sliced: false }), [encryptedUnsliced]);
  });

  it('serializes an unencrypted message into three slices', () => {
    const payload = serializeTlv([1, 2, 3, 4].map((tag) => ({ tag, value: tlvValue.u32(0) })));
    assert.deepEqual(serializeFrames({ serviceId: 1, commandId: 2, payload }, { sliceSize: 0x10 }), unencryptedSliced);
  });

  it('falls back to a single frame when the message fits one slice', () => {
    assert.deepEqual(serializeFrames({ serviceId: 1, commandId: 2, payload: u32Tlv }), [unencryptedUnsliced]);
  });

  it('roundtrips every unencrypted Gadgetbridge frame byte for byte', () => {
    for (const frame of unencryptedFrames) assert.deepEqual(serializeFrames(decodeOne(frame)), [frame]);
  });

  it('computes the CRC over magic..payload with CRC-16/XMODEM', () => {
    assert.equal(crc16Xmodem(unencryptedUnsliced.subarray(0, -2)), 0xa4f0);
    assert.equal(crc16Xmodem(new TextEncoder().encode('123456789')), 0x31c3); // XMODEM check value
  });
});

describe('decoding (Gadgetbridge TestHuaweiPacket)', () => {
  it('decodes an unknown unencrypted message', async () => {
    assert.deepEqual(await decodeMessage(decodeOne(unknownUnencrypted)), {
      serviceId: 0x7f, commandId: 0x7f, kind: 'tlv', tlv: [{ tag: 1, value: hex('03 04') }], encrypted: false,
    });
  });

  it('decodes and decrypts an unknown encrypted message', async () => {
    assert.deepEqual(await decodeMessage(decodeOne(unknownEncrypted), zeroSession(), cipher), {
      serviceId: 0x7f, commandId: 0x7f, kind: 'tlv', tlv: [{ tag: 1, value: hex('03 04') }], encrypted: true,
    });
  });

  it('decodes and decrypts the FindPhone response', async () => {
    assert.deepEqual(await decodeMessage(decodeOne(findPhoneEncrypted), zeroSession(), cipher), {
      serviceId: 0x0b, commandId: 0x01, kind: 'tlv', tlv: [{ tag: 1, value: hex('00') }], encrypted: true,
    });
  });

  it('reassembles the three Gadgetbridge slices into one message', () => {
    const reassembler = new FrameReassembler();
    assert.deepEqual(reassembler.push(unencryptedSliced[0]!), []);
    assert.deepEqual(reassembler.push(unencryptedSliced[1]!), []);
    const [message] = messages(reassembler.push(unencryptedSliced[2]!));
    assert.deepEqual(message, {
      serviceId: 1, commandId: 2, payload: serializeTlv([1, 2, 3, 4].map((tag) => ({ tag, value: tlvValue.u32(0) }))),
    });
  });

  it('delivers file-transfer payloads raw instead of parsing them as TLV', async () => {
    const raw = hex('ff ff 00 13 37');
    const [frame] = serializeFrames({ serviceId: 0x2c, commandId: 0x05, payload: raw });
    assert.deepEqual(await decodeMessage(decodeOne(frame!)), { serviceId: 0x2c, commandId: 0x05, kind: 'raw', payload: raw, encrypted: false });
  });
});

describe('reassembly of BLE notification chunks', () => {
  it('waits for a frame split across two notifications', () => {
    const reassembler = new FrameReassembler();
    assert.deepEqual(reassembler.push(unknownUnencrypted.subarray(0, 2)), []);
    assert.deepEqual(reassembler.push(unknownUnencrypted.subarray(2, 7)), []);
    assert.equal(messages(reassembler.push(unknownUnencrypted.subarray(7))).length, 1);
  });

  it('delivers two frames from one notification, in order', () => {
    const chunk = new Uint8Array([...unknownUnencrypted, ...unencryptedUnsliced]);
    assert.deepEqual(messages(new FrameReassembler().push(chunk)).map((m) => m.serviceId), [0x7f, 0x01]);
  });

  it('rejects a bad checksum but keeps the valid frame next to it', () => {
    const corrupted = unknownUnencrypted.slice();
    corrupted[corrupted.length - 1]! ^= 0xff;
    const results = new FrameReassembler().push(new Uint8Array([...corrupted, ...unencryptedUnsliced]));
    assert.deepEqual(errorCodes(results), ['BAD_CHECKSUM']);
    assert.deepEqual(results.flatMap((r) => (r.ok ? [r.message.serviceId] : [])), [0x01]);
  });

  it('rejects a wrong magic byte and drops the buffer', () => {
    const reassembler = new FrameReassembler();
    assert.deepEqual(errorCodes(reassembler.push(hex('00 01 02'))), ['BAD_MAGIC']);
    assert.equal(messages(reassembler.push(unknownUnencrypted)).length, 1);
  });

  it('rejects an empty or negative length', () => {
    assert.deepEqual(errorCodes(new FrameReassembler().push(hex('5a 00 00 00 00'))), ['BAD_LENGTH']);
    assert.deepEqual(errorCodes(new FrameReassembler().push(hex('5a 80 00'))), ['BAD_LENGTH']);
  });

  it('rejects a middle or last slice without a first slice', () => {
    const reassembler = new FrameReassembler();
    assert.deepEqual(errorCodes(reassembler.push(unencryptedSliced[1]!)), ['SLICE_OUT_OF_ORDER']);
    assert.deepEqual(errorCodes(reassembler.push(unencryptedSliced[2]!)), ['SLICE_OUT_OF_ORDER']);
  });

  it('discards an abandoned sliced message when a new first slice arrives', () => {
    const [abandoned] = serializeFrames({ serviceId: 9, commandId: 9, payload: new Uint8Array(40) }, { sliceSize: 0x10 });
    const reassembler = new FrameReassembler();
    assert.deepEqual(reassembler.push(abandoned!), []);
    const [message] = messages(unencryptedSliced.flatMap((s) => reassembler.push(s)));
    assert.deepEqual([message?.serviceId, message?.commandId], [1, 2]);
  });

  it('bounds the size of a sliced message', () => {
    const payload = new Uint8Array(100);
    const frames = serializeFrames({ serviceId: 1, commandId: 2, payload }, { sliceSize: 0x20 });
    const reassembler = new FrameReassembler({ maxMessageSize: 64 });
    const codes = frames.flatMap((f) => errorCodes(reassembler.push(f)));
    assert.ok(codes.includes('MESSAGE_TOO_LARGE'));
  });
});

describe('encodeMessage / decodeMessage', () => {
  it('roundtrips an encrypted, sliced message through the reassembler', async () => {
    const send = { secretKey: Uint8Array.from({ length: 16 }, (_, i) => i * 3), encryptMethod: 1, deviceSupportType: 0, encryptionCounter: 0 };
    const tlv = [{ tag: 1, value: new Uint8Array(300).fill(0x42) }];
    const frames = await encodeMessage(0x07, 0x0b, tlv, { crypto: { session: send, cipher }, sliceSize: 0x40 });
    assert.ok(frames.length > 1);
    assert.equal(send.encryptionCounter, 1);
    const reassembler = new FrameReassembler();
    const [message] = messages(frames.flatMap((f) => reassembler.push(f)));
    const decoded = await decodeMessage(message!, { ...send }, cipher);
    assert.deepEqual(decoded, { serviceId: 0x07, commandId: 0x0b, kind: 'tlv', tlv, encrypted: true });
  });
});
