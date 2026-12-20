// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { band10BoundToOtherAppReply, band10LinkParamsResponse, band10SecurityNegotiationTags } from './__fixtures__/band10-capture.ts';
import { hex } from './__fixtures__/gadgetbridge-vectors.ts';
import { fromHex, toHex } from './hichain.ts';
import { concatBytes } from './tlv.ts';
import {
  FrameReassembler,
  HICHAIN_GROUP_ID,
  HuaweiCodecError,
  HuaweiLink,
  batteryLevelRequest,
  encodeMessage,
  parseBatteryLevel,
  authenticate,
  decodeMessage,
  decryptPinCode,
  getBytes,
  getString,
  getUint,
  hiChainAuthMode,
  isHiChainAuthType,
  linkParamsRequest,
  parseAuthType,
  parseLinkParams,
  serializeFrames,
  serializeTlv,
  securityNegotiationRequest,
  tlvValue,
  webCryptoCipher,
  webCryptoHashes,
  type AuthRequest,
  type BleTransport,
  type CryptoSession,
  type LinkParams,
  type Tlv,
} from './index.ts';

const cipher = webCryptoCipher();
const hashes = webCryptoHashes();
const utf8 = (s: string) => new TextEncoder().encode(s);

/** Deterministic, distinct bytes per call: tests only. */
function seededRandom(start = 1) {
  let n = start;
  return (length: number) => Uint8Array.from({ length }, () => n++ & 0xff);
}

async function decodeTlv(frame: Uint8Array): Promise<Tlv> {
  const [result] = new FrameReassembler().push(frame);
  assert.ok(result?.ok);
  const decoded = await decodeMessage(result.message);
  assert.equal(decoded.kind, 'tlv');
  return decoded.tlv;
}

describe('crypto primitives', () => {
  it('GCM with AAD round-trips and rejects a different AAD', async () => {
    const key = new Uint8Array(32).fill(7);
    const iv = new Uint8Array(12).fill(3);
    const ct = await cipher.encrypt('gcm', utf8('challenge'), key, iv, utf8('aad-1'));
    assert.deepEqual(await cipher.decrypt('gcm', ct, key, iv, utf8('aad-1')), utf8('challenge'));
    await assert.rejects(cipher.decrypt('gcm', ct, key, iv, utf8('aad-2')));
  });

  it('SHA-256, HMAC-SHA256 (RFC 4231 #1) and HKDF-SHA256 (RFC 5869 #1)', async () => {
    assert.equal(toHex(await hashes.sha256(utf8('abc'))), 'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD');
    const mac = await hashes.hmacSha256(new Uint8Array(20).fill(0x0b), utf8('Hi There'));
    assert.equal(toHex(mac), 'B0344C61D8DB38535CA8AFCEAF0BF12B881DC200C9833DA726E9376C2E32CFF7');
    const okm = await hashes.hkdfSha256(
      new Uint8Array(22).fill(0x0b),
      hex('00 01 02 03 04 05 06 07 08 09 0a 0b 0c'),
      hex('f0 f1 f2 f3 f4 f5 f6 f7 f8 f9'),
      42,
    );
    assert.equal(
      toHex(okm),
      '3CB25F25FAACD57A90434F64D0362F2A2D2D0A90CF1A5A4C5DB02D56ECC4C5BF34007208D5B887185865',
    );
  });
});

describe('LinkParams (TestDeviceConfig vectors)', () => {
  it('serializes the request identically to Gadgetbridge', () => {
    const [frame] = serializeFrames({ serviceId: 0x01, commandId: 0x01, payload: serializeTlv(linkParamsRequest()) }, { sliced: false });
    assert.deepEqual(frame, hex('5a 00 0b 00 01 01 01 00 02 00 03 00 04 00 f1 3b'));
  });

  it('parses the response', async () => {
    const tlv = await decodeTlv(
      hex('5a 00 1b 00 01 01 03 02 00 14 05 12 00 01 6a a2 96 e3 76 41 b1 0c f8 aa f7 47 05 5d 0a a3 e8 9f'),
    );
    const link = parseLinkParams(tlv);
    assert.equal(link.mtu, 0x14);
    assert.equal(link.sliceSize, 0xf4);
    assert.equal(link.authVersion, 0x01);
    assert.deepEqual(link.serverNonce, hex('6a a2 96 e3 76 41 b1 0c f8 aa f7 47 05 5d 0a a3'));
  });

  it('rejects a response without server nonce', async () => {
    const tlv = await decodeTlv(
      hex('5a 00 17 00 01 01 01 12 00 01 6a a2 96 e3 76 41 b1 0c f8 aa f7 47 05 5d 0a a3 dd 41'),
    );
    assert.throws(() => parseLinkParams(tlv), { code: 'AUTH_FAILED' });
  });
});

describe('auth path selection', () => {
  it('maps deviceSupportType to authMode like Gadgetbridge', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 8].map(hiChainAuthMode), [undefined, 2, undefined, 2, 4, undefined]);
  });

  it('builds SecurityNegotiation for authMode 4 with encryptMethod 1', () => {
    const tlv = securityNegotiationRequest(4, utf8('ID'), 'Pixel', 1);
    assert.deepEqual(
      tlv.map((e) => e.tag),
      [0x01, 0x02, 0x05, 0x03, 0x04, 0x06, 0x07, 0x0d],
    );
    assert.equal(getString(tlv, 0x07), 'Pixel');
    assert.deepEqual(
      securityNegotiationRequest(2, utf8('ID'), 'Pixel', 0).map((e) => e.tag),
      [0x01, 0x02, 0x05, 0x03, 0x04],
    );
  });

  it('derives authType like SecurityNegotiation.Response', () => {
    const t = (...entries: [number, number][]) => entries.map(([tag, v]) => ({ tag, value: tlvValue.u8(v) }));
    assert.equal(parseAuthType(t([0x01, 0x01])), 0x0186a0);
    assert.equal(parseAuthType(t([0x01, 0x04], [0x02, 0x01])), 0x05); // 1 ^ 4
    assert.equal(parseAuthType(t([0x02, 0x02])), 0x02);
    assert.equal(parseAuthType(t([0x02, 0x02], [0x7f, 0x09])), 0x09);
    assert.equal(parseAuthType([]), -1);
    assert.deepEqual([0x0186a0, 0x05, 0x06, 0x01, 0x02, -1].map(isHiChainAuthType), [true, true, true, false, false, false]);
  });
});

/**
 * Band side of the handshake, written from the same Gadgetbridge sources: it checks internal
 * consistency of the port, not wire compatibility (that needs a real capture).
 */
class FakeBand {
  readonly requests: AuthRequest[] = [];
  readonly pin = utf8('123456');
  readonly bandAuthId = utf8('BAND-AUTH-ID');
  authToken: Uint8Array = new Uint8Array(32).fill(0xa5);
  hichainErrorCode = 0;
  tamperToken = false;
  private readonly random = seededRandom(200);
  private psk: Uint8Array = new Uint8Array();
  private randSelf: Uint8Array = new Uint8Array();
  private randPeer: Uint8Array = new Uint8Array();
  private phoneId: Uint8Array = new Uint8Array();
  private sessionKey: Uint8Array = new Uint8Array();
  private challenge: Uint8Array = new Uint8Array();
  lastReturnKey?: Uint8Array;

  private readonly link: Pick<LinkParams, 'deviceSupportType' | 'encryptMethod' | 'authVersion'>;

  constructor(link: Pick<LinkParams, 'deviceSupportType' | 'encryptMethod' | 'authVersion'>) {
    this.link = link;
  }

  exchange = async (request: AuthRequest): Promise<Tlv> => {
    this.requests.push(request);
    assert.equal(request.serviceId, 0x01);
    switch (request.commandId) {
      case 0x01: {
        const nonce = concatBytes([Uint8Array.of(0x00, this.link.authVersion), new Uint8Array(16).fill(9)]);
        return [
          { tag: 0x05, value: nonce },
          { tag: 0x07, value: tlvValue.u8(this.link.deviceSupportType) },
          { tag: 0x0c, value: tlvValue.u8(this.link.encryptMethod) },
        ];
      }
      case 0x33:
        return [{ tag: 0x01, value: tlvValue.u8(0x01) }];
      case 0x2c: {
        const iv = this.random(this.link.encryptMethod === 1 ? 12 : 16);
        const key = this.link.authVersion === 1 ? hex('70 fb 6c 24 03 5f db 55 2f 38 89 8a ee de 3f 69') : new Uint8Array(16);
        const message = await cipher.encrypt(this.link.encryptMethod === 1 ? 'gcm' : 'cbc', this.pin, key, iv);
        return [
          { tag: 0x01, value: message },
          { tag: 0x02, value: iv },
        ];
      }
      case 0x28:
        return this.hichain(request.tlv);
      default:
        throw new Error(`unexpected command ${request.commandId}`);
    }
  };

  private async hichain(tlv: Tlv): Promise<Tlv> {
    const op = getUint(tlv, 0x02);
    const value = JSON.parse(getString(tlv, 0x01)!) as { message: number; payload: Record<string, string> };
    const p = value.payload;
    const reply = (payload: Record<string, unknown>): Tlv => [
      { tag: 0x01, value: utf8(`${JSON.stringify({ payload })}\0`) }, // NUL-terminated, as the real band
      { tag: 0x04, value: tlvValue.u8(0) },
    ];
    if (this.hichainErrorCode) return reply({ errorCode: this.hichainErrorCode });
    const step = value.message & 0x0f;
    if (step === 1) {
      this.randSelf = fromHex(p.isoSalt!);
      this.phoneId = fromHex(p.peerAuthId!);
      this.randPeer = this.random(16);
      const key = op === 1 ? await hashes.sha256(utf8(toHex(this.pin))) : this.authToken;
      this.psk = await hashes.hmacSha256(key, fromHex(p.seed!));
      const token = await hashes.hmacSha256(
        this.psk,
        concatBytes([this.randPeer, this.randSelf, this.phoneId, this.bandAuthId]),
      );
      if (this.tamperToken) token[0]! ^= 1;
      return reply({ isoSalt: toHex(this.randPeer), peerAuthId: toHex(this.bandAuthId), peerUserType: 0, token: toHex(token) });
    }
    if (step === 2) {
      const expected = await hashes.hmacSha256(
        this.psk,
        concatBytes([this.randSelf, this.randPeer, this.bandAuthId, this.phoneId]),
      );
      assert.equal(p.token, toHex(expected));
      const salt = concatBytes([this.randSelf, this.randPeer]);
      this.sessionKey = await hashes.hkdfSha256(this.psk, salt, utf8('hichain_iso_session_key'), 32);
      return reply({ returnCodeMac: toHex(await hashes.hmacSha256(this.psk, new Uint8Array(4))) });
    }
    if (step === 3 && op === 1) {
      this.challenge = await cipher.decrypt('gcm', fromHex(p.encData!), this.sessionKey, fromHex(p.nonce!), utf8('hichain_iso_exchange'));
      const nonce = this.random(12);
      const enc = await cipher.encrypt('gcm', this.authToken, this.sessionKey, nonce, this.challenge);
      return reply({ nonce: toHex(nonce), encAuthToken: toHex(enc) });
    }
    // Step 4 (sent as message 3 on reconnect, as in Gadgetbridge).
    const result = await cipher.decrypt('gcm', fromHex(p.encResult!), this.sessionKey, fromHex(p.nonce!), utf8('hichain_iso_result'));
    assert.deepEqual(result, new Uint8Array(4));
    if (op === 2) {
      const salt = concatBytes([this.randSelf, this.randPeer]);
      this.lastReturnKey = await hashes.hkdfSha256(this.sessionKey, salt, utf8('hichain_return_key'), 32);
    }
    return [{ tag: 0x04, value: tlvValue.u8(1) }];
  }
}

// LinkParams of our Band 10 (NOR-B19, 5.0.0.167), read on 2026-12-20: GCM comes from deviceSupportType 4.
const band10 = { deviceSupportType: 4, encryptMethod: 0, authVersion: 1 };
const deps = () => ({ hashes, cipher, randomBytes: seededRandom(), now: () => 1_700_000_000_000 });

describe('authenticate against a simulated band', () => {
  it('binds with the PIN, then reconnects and derives the session key', async () => {
    const band = new FakeBand(band10);
    const result = await authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'Pixel' }, deps());

    assert.deepEqual(result.newAuthToken, band.authToken);
    assert.deepEqual(result.session.secretKey, band.lastReturnKey);
    assert.equal(result.session.deviceSupportType, 4);
    assert.deepEqual(
      band.requests.map((r) => [r.commandId, r.sliced, r.timeoutMs]),
      [
        [0x01, false, 5000],
        [0x33, true, 5000],
        [0x2c, true, 5000],
        [0x28, true, 30000],
        [0x28, true, 5000],
        [0x28, true, 5000],
        [0x28, true, 5000],
        [0x28, true, 5000],
        [0x28, true, 5000],
        [0x28, true, 5000],
      ],
    );
    const messages = band.requests
      .filter((r) => r.commandId === 0x28)
      .map((r) => (JSON.parse(getString(r.tlv, 0x01)!) as { message: number }).message);
    assert.deepEqual(messages, [1, 2, 3, 4, 0x11, 0x12, 0x13]);
  });

  it('serializes HiChain step 1 with Gadgetbridge key order and TLV layout', async () => {
    const band = new FakeBand(band10);
    await authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'Pixel' }, deps());
    const step1 = band.requests.find((r) => r.commandId === 0x28)!;
    const json = getString(step1.tlv, 0x01)!;
    const payload = (JSON.parse(json) as { payload: Record<string, string> }).payload;
    assert.equal(
      json,
      '{"authForm":0,"payload":{"version":{"minVersion":"1.0.0","currentVersion":"2.0.16"},' +
        `"isoSalt":"${payload.isoSalt}","peerAuthId":"${toHex(utf8('A1B2'))}","operationCode":1,` +
        `"seed":"${payload.seed}","peerUserType":0},"groupAndModuleVersion":"2.0.1","message":1,` +
        `"requestId":"1700000000000","groupId":"${HICHAIN_GROUP_ID}","groupName":"health_group_name",` +
        '"groupOp":2,"groupType":256,"peerDeviceId":"A1B2","connDeviceId":"A1B2","appId":"com.huawei.health","ownerName":""}',
    );
    assert.equal(getUint(step1.tlv, 0x02), 1);
    assert.deepEqual(getBytes(step1.tlv, 0x03), hex('00 00 01 8b cf e5 68 00'));
  });

  it('reconnects with a stored token: no PIN, no step 3, no new token', async () => {
    const band = new FakeBand(band10);
    const result = await authenticate(
      band.exchange,
      { deviceUuid: 'A1B2', phoneModel: 'Pixel', authToken: band.authToken },
      deps(),
    );
    assert.equal(result.newAuthToken, undefined);
    assert.deepEqual(result.session.secretKey, band.lastReturnKey);
    assert.ok(!band.requests.some((r) => r.commandId === 0x2c));
  });

  it('works with CBC PIN encryption (encryptMethod 0, deviceSupportType 1)', async () => {
    const band = new FakeBand({ deviceSupportType: 1, encryptMethod: 0, authVersion: 1 });
    const result = await authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'Pixel' }, deps());
    assert.deepEqual(result.session.secretKey, band.lastReturnKey);
  });

  it('works with GCM PIN encryption (encryptMethod 1, deviceSupportType 4)', async () => {
    const band = new FakeBand({ ...band10, encryptMethod: 1 });
    const result = await authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'Pixel' }, deps());
    assert.deepEqual(result.session.secretKey, band.lastReturnKey);
  });

  it('fails without leaking secrets when the stored token is wrong', async () => {
    const band = new FakeBand(band10);
    const wrong = new Uint8Array(32).fill(0x11);
    const error = await authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'P', authToken: wrong }, deps()).then(
      () => assert.fail('should fail'),
      (e: unknown) => e,
    );
    assert.ok(error instanceof HuaweiCodecError);
    assert.equal(error.code, 'AUTH_FAILED');
    assert.ok(!/[0-9A-F]{16}/i.test(error.message));
    assert.equal(band.requests.filter((r) => r.commandId === 0x28).length, 1); // step 2 never sent
  });

  it('fails when the band token is tampered', async () => {
    const band = new FakeBand(band10);
    band.tamperToken = true;
    await assert.rejects(authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'P' }, deps()), { code: 'AUTH_FAILED' });
  });

  it('fails with the HiChain errorCode', async () => {
    const band = new FakeBand(band10);
    band.hichainErrorCode = 5;
    await assert.rejects(authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'P' }, deps()), /errorCode 5/);
  });

  it('rejects an unexpected step', async () => {
    const band = new FakeBand(band10);
    const exchange = async (r: AuthRequest) => (r.commandId === 0x28 ? [{ tag: 0x04, value: tlvValue.u8(1) }] : band.exchange(r));
    await assert.rejects(authenticate(exchange, { deviceUuid: 'A1B2', phoneModel: 'P' }, deps()), /expected step 1, got 4/);
  });

  it('rejects non-HiChain devices explicitly', async () => {
    const band = new FakeBand({ deviceSupportType: 2, encryptMethod: 0, authVersion: 1 });
    await assert.rejects(authenticate(band.exchange, { deviceUuid: 'A1B2', phoneModel: 'P' }, deps()), { code: 'AUTH_UNSUPPORTED' });
  });
});

/**
 * The simulated band behind BLE frames, as the app runs it: HuaweiLink writes frames, the band
 * reassembles them and answers with notifications of at most `notifySize` bytes. After the
 * handshake it reads and writes encrypted, with the session key it derived itself.
 */
class FrameBand implements BleTransport {
  readonly frameSizes: number[] = [];
  readonly encryptedRequests: boolean[] = [];
  #listener?: (chunk: Uint8Array) => void;
  readonly #reassembler = new FrameReassembler();
  readonly #band: FakeBand;
  readonly #notifySize: number;

  constructor(band: FakeBand, notifySize: number) {
    this.#band = band;
    this.#notifySize = notifySize;
  }

  onNotification(listener: (chunk: Uint8Array) => void) {
    this.#listener = listener;
    return () => (this.#listener = undefined);
  }

  async write(frame: Uint8Array) {
    this.frameSizes.push(frame.length);
    for (const result of this.#reassembler.push(frame)) {
      assert.ok(result.ok);
      const session = this.#session();
      const request = await decodeMessage(result.message, session, cipher);
      assert.equal(request.kind, 'tlv');
      this.encryptedRequests.push(request.encrypted);
      const reply: Tlv =
        request.commandId === 0x08
          ? [{ tag: 0x02, value: Uint8Array.of(77) }]
          : await this.#band.exchange({ ...request, sliced: true, timeoutMs: 0 });
      const frames = await encodeMessage(request.serviceId, request.commandId, reply, session && { crypto: { session, cipher } });
      setTimeout(() => {
        for (const f of frames) {
          for (let i = 0; i < f.length; i += this.#notifySize) this.#listener?.(f.subarray(i, i + this.#notifySize));
        }
      }, 0);
    }
  }

  #session(): CryptoSession | undefined {
    const key = this.#band.lastReturnKey;
    return key && { secretKey: key, encryptMethod: 1, deviceSupportType: 4, encryptionCounter: 0 };
  }
}

describe('authenticate over HuaweiLink (BLE frames)', () => {
  it('binds, reconnects and then talks encrypted, with every write within the slice size', async () => {
    const band = new FakeBand(band10);
    const transport = new FrameBand(band, 20);
    const link = new HuaweiLink(transport, { cipher, randomBytes: seededRandom(300) });

    const result = await authenticate(link.exchange, { deviceUuid: 'A1B2', phoneModel: 'Pixel' }, deps());
    assert.deepEqual(result.session.secretKey, band.lastReturnKey);
    assert.ok(transport.frameSizes.every((size) => size <= 0xf4), 'no write exceeds the slice size');
    assert.ok(transport.frameSizes.length > band.requests.length, 'HiChain messages span several slices');
    assert.ok(transport.encryptedRequests.every((encrypted) => !encrypted), 'the handshake goes in clear');

    link.setSession(result.session, 0xf4);
    const battery = parseBatteryLevel(
      await link.exchange({ serviceId: 0x01, commandId: 0x08, tlv: batteryLevelRequest(), sliced: true, timeoutMs: 1000 }),
    );
    assert.equal(battery.multiLevel?.[0], 77);
    assert.equal(transport.encryptedRequests.at(-1), true, 'requests after the handshake are encrypted');
    link.close();
  });
});

describe('PinCode', () => {
  it('decrypts with the digest secret of the auth version', async () => {
    const iv = new Uint8Array(16).fill(1);
    const key = hex('93 ac de f7 6a cb 09 85 7d bf e5 26 1a ab cd 78'); // v2
    const message = await cipher.encrypt('cbc', utf8('PIN'), key, iv);
    const link = { authVersion: 2, encryptMethod: 0 } as LinkParams;
    const tlv = [
      { tag: 0x01, value: message },
      { tag: 0x02, value: iv },
    ];
    assert.deepEqual(await decryptPinCode(tlv, link, cipher), utf8('PIN'));
  });
});

describe('Band 10 capture (band-s1, 5.0.0.167)', () => {
  const toTlv = (entries: readonly (readonly [number, number | string])[]): Tlv =>
    entries.map(([tag, v]) => ({ tag, value: typeof v === 'string' ? utf8(v) : tlvValue.u8(v) }));

  it('parses the real LinkParams response', async () => {
    const link = parseLinkParams(await decodeTlv(band10LinkParamsResponse));
    assert.deepEqual(
      [link.protocolVersion, link.sliceSize, link.mtu, link.authVersion, link.deviceSupportType, link.bondState, link.encryptMethod],
      [2, 0xf4, 0xf4, 1, 4, 2, 0],
    );
    assert.equal(hiChainAuthMode(link.deviceSupportType), 4);
  });

  it('negotiates HiChain3 (authType 5)', () => {
    const authType = parseAuthType(toTlv(band10SecurityNegotiationTags));
    assert.equal(authType, 5);
    assert.ok(isHiChainAuthType(authType));
  });

  it('aborts when the band is still bound to another app instead of proceeding like Gadgetbridge', async () => {
    const band = new FakeBand(band10);
    const exchange = async (r: AuthRequest) => (r.commandId === 0x28 ? toTlv(band10BoundToOtherAppReply) : band.exchange(r));
    await assert.rejects(authenticate(exchange, { deviceUuid: 'A1B2', phoneModel: 'P' }, deps()), {
      code: 'AUTH_FAILED',
      message: /expected step 1, got 4/,
    });
  });
});
