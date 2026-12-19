// SPDX-License-Identifier: AGPL-3.0-or-later
// Test vectors copied from Gadgetbridge app/src/test/java/nodomain/freeyourgadget/gadgetbridge/
// devices/huawei/{TestHuaweiPacket,TestHuaweiTLV,TestVarInt}.java @ b7bbf2c3b.
// All encrypted vectors use an all-zero 16-byte key and IV, deviceSupportType 0, CBC mode.
// Synthetic data: no real device or user information.

export const hex = (text: string): Uint8Array =>
  Uint8Array.from(text.trim().split(/\s+/).filter(Boolean), (byte) => Number.parseInt(byte, 16));

export const ZERO_KEY = new Uint8Array(16);
export const ZERO_IV = new Uint8Array(16);

/** TestVarInt: [value, encoded] */
export const varIntVectors: Array<[number, string]> = [
  [0, '00'],
  [17, '11'],
  [0x80, '81 00'],
  [460, '83 4c'],
];

/** TestHuaweiTLV.testEncrypt/testDecrypt: TLV {0x01: CA FE} encrypted with zero key/IV. */
export const tlvCbcCiphertext = hex('0e a0 01 bb 1e da cb 09 83 20 40 7d 97 1b f6 d0');

/** TestHuaweiPacket.testUnencryptedUnslicedSerialize: svc 0x01, cmd 0x02, TLV {0x03: u32 0x05060708}. */
export const unencryptedUnsliced = hex('5a 00 09 00 01 02 03 04 05 06 07 08 a4 f0');

/** TestHuaweiPacket.testEncryptedUnslicedSerialize: same message, encrypted with zero key/IV. */
export const encryptedUnsliced = hex(`
  5a 00 2a 00 01 02 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
  7e 10 3b 89 fc 79 d9 05 5e ed 52 35 fe 16 a0 8a 4d 53 93 c7`);

/** TestHuaweiPacket.testUnencryptedSlicedSerialize: slice size 0x10, TLV {01..04: u32 0}. */
export const unencryptedSliced = [
  hex('5a 00 0b 01 00 01 02 01 04 00 00 00 00 02 cc 98'),
  hex('5a 00 0b 02 01 04 00 00 00 00 03 04 00 00 fa d3'),
  hex('5a 00 0a 03 02 00 00 04 04 00 00 00 00 37 ca'),
];

/** TestHuaweiPacket.testUnknownUnencryptedPacketParse: svc 0x7f, cmd 0x7f, TLV {0x01: 03 04}. */
export const unknownUnencrypted = hex('5a 00 07 00 7f 7f 01 02 03 04 40 b6');

/** TestHuaweiPacket.testUnknownEncryptedPacketParse: svc 0x7f, cmd 0x7f, decrypts to TLV {0x01: 03 04}. */
export const unknownEncrypted = hex(`
  5a 00 2a 00 7f 7f 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
  7e 10 9e 40 e1 ea 15 f6 50 80 8c 45 19 d5 2a bb 29 b8 d5 24`);

/** TestHuaweiPacket.testKnownEncryptedPacketParse: FindPhone (svc 0x0b, cmd 0x01), decrypts to TLV {0x01: false}. */
export const findPhoneEncrypted = hex(`
  5a 00 2a 00 0b 01 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
  7e 10 28 00 99 6f 2a cb 62 3a e6 54 28 54 f8 ab 54 83 f4 f4`);

/** Unencrypted single frames from TestHuaweiPacket (earphone commands): CRC/framing roundtrip. */
export const unencryptedFrames = [
  '5a 00 09 00 2b b4 01 01 02 02 01 01 03 c0',
  '5a 00 09 00 2b b4 01 01 02 02 01 00 13 e1',
  '5a 00 09 00 2b b4 01 01 02 03 01 00 24 d1',
  '5a 00 09 00 2b b4 01 01 02 03 01 01 34 f0',
  '5a 00 09 00 2b b4 01 01 02 03 01 02 04 93',
  '5a 00 0c 00 2b b4 01 01 02 02 01 01 03 01 01 75 8a',
  '5a 00 0c 00 2b b4 01 01 02 02 01 00 03 01 01 03 3e',
  '5a 00 06 00 2b 87 01 01 01 3e e4',
  '5a 00 06 00 2b 87 01 01 00 2e c5',
  '5a 00 05 00 2b 88 01 00 91 82',
  '5a 00 06 00 2b 88 01 01 01 ea 0a',
  '5a 00 06 00 2b 88 01 01 00 fa 2b',
  '5a 00 07 00 2b 5d 01 02 00 00 6f 63',
  '5a 00 07 00 2b 5d 01 02 00 01 7f 42',
  '5a 00 07 00 2b 5d 01 02 01 00 5c 52',
  '5a 00 07 00 2b 5d 01 02 01 01 4c 73',
  '5a 00 07 00 2b 5d 02 02 00 00 f4 bf',
  '5a 00 07 00 2b 5e 02 02 01 01 39 7d',
  '5a 00 06 00 2b 6c 01 01 01 a4 11',
  '5a 00 06 00 2b 6c 01 01 00 b4 30',
  '5a 00 09 00 2b 6c 7f 04 00 01 86 a0 a4 97',
].map(hex);
