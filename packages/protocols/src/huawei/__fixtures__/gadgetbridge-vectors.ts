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

// TestDeviceConfig.java (capability discovery). Encrypted ones use ZERO_KEY / ZERO_IV with CBC.
export const supportedServicesRequest = hex(
  '5a 00 5a 00 01 02 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 40 14 b1 75 7d c0 a5 32 eb c1 20 7b b8 59 db db fe 5b 01 0a 7d b7 76 fc cc 5f 22 ff 13 cb bb 4f e2 cd 6e 4b d7 7c 05 24 85 65 5f 95 32 b4 5e 16 ef ad 62 38 d5 88 63 a4 b0 29 bb 90 66 8c 3f 58 69 40 22',
);
export const supportedServicesResponse = hex(
  '5a 00 5a 00 01 02 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 40 c8 9f 1e 2f e8 31 c8 1e 92 b0 e8 9e c7 2e 76 d7 6c 64 22 5a 6c f9 af fb 8e 98 74 b6 f9 84 3c 1e 3d cb 7c 23 4f 7b 34 0c 49 bd 80 94 67 1b 5c 64 6b a4 b9 ec a7 97 95 6f 44 13 66 7c f5 9f 05 72 c9 e9',
);
export const supportedServicesBitmap = hex(
  '01 00 01 00 00 01 01 01 01 01 01 00 00 01 00 00 00 00 00 00 01 01 01 01 00 00 00 00 00 00 01 01 01 00 00 00 00 00 00 00 00 00 00 00 00 00',
);
export const supportedServicesResponseBad = hex(
  '5a 00 5a 00 01 02 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 40 28 b0 4d 00 cf e1 d1 7a 5d e7 61 0e e1 a5 e8 f9 6d 2d 32 b3 c3 7c 07 bc 11 03 8a 66 8c 47 94 86 8c 0d c6 bc df b3 00 fb 68 11 c1 b3 66 6d 85 6f f0 a9 d0 49 df f5 82 01 9f e4 60 36 81 aa 31 a1 39 d6',
);
export const supportedCommandsRequest = hex(
  '5a 00 5a 00 01 03 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 40 81 ed 07 f6 51 a3 19 bd ce 35 13 23 1e fc 1a 51 92 bb 43 c5 f5 d9 4e cc 2f e0 db b1 5e 78 66 69 61 85 46 b2 50 ec b5 3f 74 68 47 03 87 c1 b3 53 7b 53 db e8 5e 82 56 fd 16 66 03 b2 56 a3 14 70 38 3e',
);
export const supportedCommandsResponse = hex(
  '5a 00 5a 00 01 03 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 40 8b 86 29 e3 90 25 4e 14 e1 dd 96 63 66 b8 1e 4a c1 a7 49 b0 9f 21 7c e8 2c 72 93 9f ac 37 3b 4d 1a cb c2 ff 64 e5 f0 3e 5b ff b1 9c 59 b2 f1 d6 4b 2b 99 fb ea 29 66 d3 90 0b c9 f0 b4 9b 3b 3e 50 fa',
);
export const supportedCommandsInner = hex(
  '02 01 01 04 1e 01 01 01 01 01 01 01 00 01 01 01 00 01 00 01 01 01 00 00 00 00 00 00 00 00 00 00 00 00 00 02 01 02 04 06 01 01 01 01 00 01 02 01 04 04 01 01',
);
export const supportedCommandsBad02 = hex(
  '5a 00 4a 00 01 03 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 30 57 c7 f7 47 0e a9 a2 9e f3 b0 bd 02 e0 79 3c 12 e6 58 da f7 0b c3 93 8d 37 2e a9 b8 f8 f7 97 f3 22 08 df ad 2b 62 33 11 93 66 d1 ae f3 02 18 49 d0 40',
);
export const supportedCommandsBad04 = hex(
  '5a 00 2a 00 01 03 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 10 25 26 e0 79 1d 19 82 db 0a 3a 21 6e 70 52 ab f3 14 b4',
);
export const productInfoResponse = hex(
  '5a 00 4a 00 01 07 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 30 50 75 a5 4f 26 f7 74 0b b2 d8 01 ba dc 7e 40 36 d5 6d 4b 7b 8f c6 fb 48 fc 89 54 f8 bb c0 48 9e 34 0e b1 24 d8 89 02 7e 6c 3e 81 7d 38 0f d9 2a 98 e3',
);
export const batterySingle = hex(
  '5a 00 06 00 01 08 01 01 50 33 fc',
);
export const batteryMultiOnly = hex(
  '5a 00 07 00 01 08 02 02 64 63 ea fb',
);

// TestFitnessData.java (steps / heart rate). Encrypted with ZERO_KEY / ZERO_IV, CBC.
export const stepCountRequest = hex(
  '5a 00 2a 00 07 0a 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 10 4d 52 79 57 49 30 75 c6 28 5b 79 d5 ab 89 0d 1e a9 c9',
);
export const stepCountResponse = hex(
  '5a 00 2a 00 07 0a 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 10 f6 fb c0 b6 4f 9a fa 77 53 28 7d 13 ca 49 da fd d4 93',
);
export const stepDataRequest = hex(
  '5a 00 2a 00 07 0b 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 10 f6 fb c0 b6 4f 9a fa 77 53 28 7d 13 ca 49 da fd 3a 37',
);
export const stepDataResponse = hex(
  '5a 00 5a 00 07 0b 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 40 dc b7 f6 aa b2 f1 03 53 25 39 e4 79 dd bf 18 7b 98 30 b7 4c 33 d2 0c a5 ee fe 5f a5 12 20 ec 79 38 ec 9e 4d fc c3 5c 59 67 51 4b ef 50 48 b7 f8 c7 e3 f7 df 82 b4 1a b8 94 78 0d da 53 e3 be bf 21 c2',
);
export const stepDataResponseSingleByte = hex(
  '5a 00 3a 00 07 0b 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 20 cf a7 76 30 69 a3 83 6e d2 84 70 c8 ca 94 87 d2 0d 1e f5 60 72 a4 d9 8f f6 df 09 35 3c 86 62 00 0a 3b',
);
export const stepDataResponseNoCount = hex(
  '5a 00 2a 00 07 0b 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 10 4c dd 99 79 f6 3c 1e bb 0a 95 8d 12 05 81 7f ff eb 45',
);
export const stepDataResponseSpo = hex(
  '5a 00 3a 00 07 0b 7c 01 01 7d 10 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 7e 20 30 df 42 c9 79 91 36 3d 80 6b 99 d3 3f bf 1f 1e c1 0b bf cd ae 38 89 60 60 f7 93 84 3a 09 d3 77 1e b9',
);
