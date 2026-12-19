// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Huawei LPv2 codec (framing, slices, CRC, TLV, payload encryption).
// Ported to TypeScript from Gadgetbridge (https://codeberg.org/Freeyourgadget/Gadgetbridge),
// revision b7bbf2c3b58bac46f7403ffbac421506d2b4428c, files devices/huawei/HuaweiPacket.java,
// HuaweiTLV.java, HuaweiCrypto.java and util/CheckSums.java, util/CryptoUtils.java.
// Original copyright: Gadgetbridge contributors (Damien Gaignon, Martin.JM and others),
// licensed under the GNU Affero General Public License v3 or later. See ../../LICENSE.

export { crc16Xmodem } from './crc16.ts';
export {
  aesMode,
  decryptIfEncrypted,
  defaultRandomBytes,
  encryptPayload,
  nextIv,
  type AesCipher,
  type AesMode,
  type CryptoSession,
  type RandomBytes,
} from './crypto.ts';
export { HuaweiCodecError, type HuaweiCodecErrorCode } from './errors.ts';
export { decodeMessage, encodeMessage, type DecodedMessage, type EncodeOptions } from './message.ts';
export { FrameReassembler, hasRawPayload, serializeFrames, type Message, type ReassemblyResult } from './packet.ts';
export {
  getBool,
  getBytes,
  getNested,
  getString,
  getUint,
  parseTlv,
  serializeTlv,
  tlvValue,
  type Tlv,
  type TlvEntry,
} from './tlv.ts';
export { decodeVarInt, encodeVarInt } from './varint.ts';
export { webCryptoCipher } from './webcrypto.ts';
