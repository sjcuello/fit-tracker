// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FrameReassembler,
  HuaweiLink,
  decodeMessage,
  encodeMessage,
  getUint,
  tlvValue,
  webCryptoCipher,
  type BleTransport,
  type CryptoSession,
  type DecodedMessage,
  type Tlv,
} from './index.ts';

const cipher = webCryptoCipher();
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

type Responder = (request: DecodedMessage & { kind: 'tlv' }) => Promise<Uint8Array[]> | Uint8Array[];

/** Plays the band: decodes what the phone writes and answers through the notification listener. */
class FakeTransport implements BleTransport {
  public readonly writes: Uint8Array[] = [];
  public readonly requests: (DecodedMessage & { kind: 'tlv' })[] = [];
  public session: CryptoSession | undefined;
  #listener: ((chunk: Uint8Array) => void) | undefined;
  readonly #reassembler = new FrameReassembler();
  readonly #respond: Responder;

  public constructor(respond: Responder) {
    this.#respond = respond;
  }

  public async write(frame: Uint8Array): Promise<void> {
    this.writes.push(frame);
    for (const result of this.#reassembler.push(frame)) {
      assert.ok(result.ok);
      const request = await decodeMessage(result.message, this.session, cipher);
      assert.equal(request.kind, 'tlv');
      this.requests.push(request);
      const reply = await this.#respond(request);
      setTimeout(() => reply.forEach((chunk) => this.notify(chunk)), 0);
    }
  }

  public onNotification(listener: (chunk: Uint8Array) => void): () => void {
    this.#listener = listener;
    return () => (this.#listener = undefined);
  }

  public notify(chunk: Uint8Array): void {
    this.#listener?.(chunk);
  }
}

const echo: Responder = (r) => encodeMessage(r.serviceId, r.commandId, [{ tag: 0x01, value: tlvValue.u8(0x2a) }]);
const request = (commandId: number, timeoutMs = 1000) => ({ serviceId: 0x01, commandId, tlv: [] as Tlv, sliced: true, timeoutMs });

describe('HuaweiLink', () => {
  it('writes the request frames and resolves with the matching reply, even split across notifications', async () => {
    const transport = new FakeTransport(async (r) => {
      const [frame] = await echo(r);
      return [frame!.subarray(0, 3), frame!.subarray(3)];
    });
    const link = new HuaweiLink(transport, { cipher });
    const tlv = await link.exchange({ ...request(0x02), sliced: false });
    assert.equal(getUint(tlv, 0x01), 0x2a);
    assert.deepEqual([...transport.writes[0]!.subarray(3, 6)], [0x00, 0x01, 0x02], 'no slice marker, then service/command');
  });

  it('keeps one request in flight: the second is written only after the first reply', async () => {
    const order: string[] = [];
    const transport = new FakeTransport((r) => {
      order.push(`write ${r.commandId}`);
      return echo(r);
    });
    const link = new HuaweiLink(transport, { cipher });
    await Promise.all([
      link.exchange(request(0x02)).then(() => order.push('reply 2')),
      link.exchange(request(0x03)).then(() => order.push('reply 3')),
    ]);
    assert.deepEqual(order, ['write 2', 'reply 2', 'write 3', 'reply 3']);
  });

  it('times out, then hands the late reply to onUnsolicited and keeps working', async () => {
    const unsolicited: DecodedMessage[] = [];
    let silent = true;
    const transport = new FakeTransport((r) => (silent ? [] : echo(r)));
    const link = new HuaweiLink(transport, { cipher });
    link.onUnsolicited((m) => unsolicited.push(m));
    await assert.rejects(link.exchange(request(0x02, 10)), { code: 'TIMEOUT' });

    for (const frame of await encodeMessage(0x01, 0x02, [])) transport.notify(frame);
    await tick();
    assert.deepEqual(unsolicited.map((m) => m.commandId), [0x02]);

    silent = false;
    assert.equal(getUint(await link.exchange(request(0x03)), 0x01), 0x2a);
  });

  it('fails the pending request on a corrupt frame instead of waiting for the timeout', async () => {
    const transport = new FakeTransport(async (r) => {
      const [frame] = await echo(r);
      const bad = frame!.slice();
      bad[bad.length - 1] = bad.at(-1)! ^ 0xff;
      return [bad];
    });
    const link = new HuaweiLink(transport, { cipher });
    await assert.rejects(link.exchange(request(0x02, 5000)), { code: 'BAD_CHECKSUM' });
  });

  it('encrypts requests and decrypts replies once the session is set', async () => {
    const key = new Uint8Array(16).fill(9);
    const session = (): CryptoSession => ({ secretKey: key, encryptMethod: 0, deviceSupportType: 4, encryptionCounter: 0 });
    const transport = new FakeTransport((r) =>
      encodeMessage(r.serviceId, r.commandId, [{ tag: 0x01, value: tlvValue.u8(7) }], { crypto: { session: session(), cipher } }),
    );
    transport.session = session();
    const link = new HuaweiLink(transport, { cipher });
    link.setSession(session(), 0xf4);
    const tlv = await link.exchange({ ...request(0x08), serviceId: 0x01 });
    assert.equal(getUint(tlv, 0x01), 7);
    assert.equal(transport.requests[0]!.kind === 'tlv' && transport.requests[0]!.encrypted, true);
  });

  it('rejects the pending request when closed and stops listening', async () => {
    const transport = new FakeTransport(() => []);
    const link = new HuaweiLink(transport, { cipher });
    const pending = link.exchange(request(0x02, 5000));
    await tick();
    link.close();
    await assert.rejects(pending, { code: 'LINK_CLOSED' });
  });
});
