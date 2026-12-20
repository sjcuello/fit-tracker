// SPDX-License-Identifier: AGPL-3.0-or-later
// Encode/decode like Gadgetbridge's test params provider: zero key, zero IV, CBC.
import assert from 'node:assert/strict';

import { encryptPayload, type CryptoSession } from '../crypto.ts';
import { decodeMessage } from '../message.ts';
import { FrameReassembler, serializeFrames } from '../packet.ts';
import { serializeTlv, type Tlv } from '../tlv.ts';
import { webCryptoCipher } from '../webcrypto.ts';
import { ZERO_IV, ZERO_KEY } from './gadgetbridge-vectors.ts';

const cipher = webCryptoCipher();
const session = (): CryptoSession => ({ secretKey: ZERO_KEY, encryptMethod: 0, deviceSupportType: 0, encryptionCounter: 0 });

export async function decodeZeroIv(frame: Uint8Array): Promise<Tlv> {
  const [result] = new FrameReassembler().push(frame);
  assert.ok(result?.ok);
  const decoded = await decodeMessage(result.message, session(), cipher);
  assert.equal(decoded.kind, 'tlv');
  return decoded.tlv;
}

export async function encodeZeroIv(serviceId: number, commandId: number, tlv: Tlv): Promise<Uint8Array[]> {
  const payload = serializeTlv(await encryptPayload(serializeTlv(tlv), session(), cipher, ZERO_IV));
  return serializeFrames({ serviceId, commandId, payload });
}
