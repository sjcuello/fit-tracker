// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/HuaweiPacket.java (serialize, attemptDecrypt) @ b7bbf2c3b.

import { decryptIfEncrypted, decryptRaw, encryptPayload, nextIv, type AesCipher, type CryptoSession, type RandomBytes } from './crypto.ts';
import { hasRawPayload, serializeFrames, type Message } from './packet.ts';
import { parseTlv, serializeTlv, type Tlv } from './tlv.ts';

export type DecodedMessage =
  | { serviceId: number; commandId: number; kind: 'raw'; payload: Uint8Array; encrypted: boolean }
  | { serviceId: number; commandId: number; kind: 'tlv'; tlv: Tlv; encrypted: boolean };

export interface EncodeOptions {
  /** Present once the session key exists: the TLV is then sent encrypted. */
  crypto?: { session: CryptoSession; cipher: AesCipher; randomBytes?: RandomBytes };
  sliceSize?: number;
  sliced?: boolean;
}

export async function encodeMessage(
  serviceId: number,
  commandId: number,
  tlv: Tlv,
  { crypto, sliceSize, sliced }: EncodeOptions = {},
): Promise<Uint8Array[]> {
  let payload = serializeTlv(tlv);
  if (crypto) {
    const iv = nextIv(crypto.session, crypto.randomBytes);
    payload = serializeTlv(await encryptPayload(payload, crypto.session, crypto.cipher, iv));
  }
  return serializeFrames({ serviceId, commandId, payload }, { sliceSize, sliced });
}

export async function decodeMessage(
  message: Message,
  session?: CryptoSession,
  cipher?: AesCipher,
): Promise<DecodedMessage> {
  const { serviceId, commandId, payload } = message;
  if (hasRawPayload(message)) {
    // A file chunk may arrive wrapped in an encrypted TLV (FileDownloadService2C.BlockResponse).
    if (payload[0] === 0x7c && payload[1] === 0x01 && payload[2] === 0x01) {
      return { serviceId, commandId, kind: 'raw', payload: await decryptRaw(parseTlv(payload), session, cipher), encrypted: true };
    }
    return { serviceId, commandId, kind: 'raw', payload, encrypted: false };
  }
  const { tlv, encrypted } = await decryptIfEncrypted(parseTlv(payload), session, cipher);
  return { serviceId, commandId, kind: 'tlv', tlv, encrypted };
}
