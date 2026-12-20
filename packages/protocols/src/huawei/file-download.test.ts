// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { concatBytes, serializeTlv } from './tlv.ts';
import {
  FrameReassembler,
  HuaweiLink,
  decodeMessage,
  encodeMessage,
  downloadFile,
  getUint,
  serializeFrames,
  sleepDetailsFileRequest,
  tlvValue,
  webCryptoCipher,
  type BleTransport,
  type CryptoSession,
  type Tlv,
} from './index.ts';

const cipher = webCryptoCipher();
const session = (): CryptoSession => ({ secretKey: new Uint8Array(32).fill(4), encryptMethod: 0, deviceSupportType: 4, encryptionCounter: 0 });
const FILE_ID = 7;

interface Options {
  file: Uint8Array;
  burstSize?: number;
  maxBlockSize?: number;
  noEncrypt?: boolean;
  initReply?: Tlv;
  timeoutSeconds?: number;
  /** Mutates each chunk before it is sent. */
  tamper?: (chunk: { offset: number; data: Uint8Array }) => void;
  /** Stops answering block requests. */
  silent?: boolean;
}

/** Serves one file over 0x2C as the band would: chunks of burstSize per 0x2C/0x04 request. */
class FileBand implements BleTransport {
  readonly requests: { commandId: number; tlv: Tlv; encrypted: boolean }[] = [];
  #listener?: (chunk: Uint8Array) => void;
  readonly #reassembler = new FrameReassembler();
  readonly #o: Options;

  constructor(options: Options) {
    this.#o = options;
  }

  onNotification(listener: (chunk: Uint8Array) => void) {
    this.#listener = listener;
    return () => (this.#listener = undefined);
  }

  async write(frame: Uint8Array) {
    for (const result of this.#reassembler.push(frame)) {
      assert.ok(result.ok);
      const m = await decodeMessage(result.message, session(), cipher);
      assert.equal(m.kind, 'tlv');
      assert.equal(m.serviceId, 0x2c);
      this.requests.push({ commandId: m.commandId, tlv: m.tlv, encrypted: m.encrypted });
      const o = this.#o;
      if (m.commandId === 0x01) {
        this.#reply(
          0x01,
          o.initReply ?? [
            { tag: 0x01, value: tlvValue.string('sequence_data') },
            { tag: 0x02, value: tlvValue.u8(0x16) },
            { tag: 0x03, value: tlvValue.u8(FILE_ID) },
            { tag: 0x04, value: tlvValue.u32(o.file.length) },
            { tag: 0x7f, value: tlvValue.u32(100_000) }, // OK status next to the metadata (Band 10)
          ],
        );
      } else if (m.commandId === 0x03) {
        this.#reply(0x03, [
          { tag: 0x01, value: tlvValue.u8(FILE_ID) },
          { tag: 0x02, value: tlvValue.u8(o.timeoutSeconds ?? 5) },
          { tag: 0x03, value: tlvValue.u16(o.burstSize ?? 100) },
          { tag: 0x04, value: tlvValue.u32(o.maxBlockSize ?? 1000) },
          { tag: 0x05, value: tlvValue.bool(o.noEncrypt ?? false) },
        ]);
      } else if (m.commandId === 0x04 && !o.silent) {
        const offset = getUint(m.tlv, 0x02)!;
        const size = getUint(m.tlv, 0x03)!;
        for (let at = offset; at < offset + size; at += o.burstSize ?? 100) {
          const chunk = { offset: at, data: o.file.slice(at, Math.min(at + (o.burstSize ?? 100), offset + size)) };
          o.tamper?.(chunk);
          const body = concatBytes([Uint8Array.of(FILE_ID), tlvValue.u32(chunk.offset), Uint8Array.of(0), chunk.data]);
          // Encrypted chunk: an encrypted TLV wrapping raw bytes (FileDownloadService2C.BlockResponse).
          const payload = await this.#encryptRaw(body);
          setTimeout(() => serializeFrames({ serviceId: 0x2c, commandId: 0x05, payload }).forEach((f) => this.#notify(f)), 0);
        }
      }
    }
  }

  async #encryptRaw(body: Uint8Array): Promise<Uint8Array> {
    const iv = new Uint8Array(16).fill(1);
    const ciphertext = await cipher.encrypt('gcm', body, session().secretKey, iv);
    const tlv = [
      { tag: 0x7c, value: tlvValue.u8(1) },
      { tag: 0x7d, value: iv },
      { tag: 0x7e, value: ciphertext },
    ];
    return serializeTlv(tlv);
  }

  #reply(commandId: number, tlv: Tlv) {
    void encodeMessage(0x2c, commandId, tlv, { crypto: { session: session(), cipher } }).then((frames) =>
      setTimeout(() => frames.forEach((f) => this.#notify(f)), 0),
    );
  }

  #notify(frame: Uint8Array) {
    // Notifications of at most 20 bytes, as a small MTU would deliver them.
    for (let i = 0; i < frame.length; i += 20) this.#listener?.(frame.subarray(i, i + 20));
  }
}

function setup(options: Options) {
  const band = new FileBand(options);
  const link = new HuaweiLink(band, { cipher });
  link.setSession(session(), 0xf4);
  return { band, link };
}

const file = Uint8Array.from({ length: 2345 }, (_, i) => (i * 7) & 0xff);

describe('file download over 0x2C', () => {
  it('downloads a sleep sequence file in several blocks and chunks', async () => {
    const { band, link } = setup({ file, burstSize: 100, maxBlockSize: 1000, noEncrypt: true });
    const data = await downloadFile(link, sleepDetailsFileRequest(1_700_000_000, 1_700_086_400));
    assert.deepEqual(data, file);

    const init = band.requests[0]!;
    assert.equal(getUint(init.tlv, 0x02), 0x16);
    assert.equal(getUint(init.tlv, 0x05), 1_700_000_000);
    assert.equal(getUint(init.tlv, 0x0c), 700_013, 'dictionary class of SLEEP_DETAILS');

    const blocks = band.requests.filter((r) => r.commandId === 0x04);
    assert.deepEqual(
      blocks.map((b) => [getUint(b.tlv, 0x02), getUint(b.tlv, 0x03), getUint(b.tlv, 0x04)]),
      [
        [0, 1000, 700_013],
        [1000, 1000, 700_013],
        [2000, 345, 700_013],
      ],
    );
    assert.ok(blocks.every((b) => !b.encrypted), 'noEncrypt: block requests go in clear');
    assert.ok(band.requests.filter((r) => r.commandId !== 0x04).every((r) => r.encrypted));
    const complete = band.requests.at(-1)!;
    assert.deepEqual([complete.commandId, getUint(complete.tlv, 0x01), getUint(complete.tlv, 0x02)], [0x06, FILE_ID, 1]);
    link.close();
  });

  it('encrypts block requests unless the band says noEncrypt', async () => {
    const { band, link } = setup({ file: file.slice(0, 50), noEncrypt: false });
    assert.deepEqual(await downloadFile(link, sleepDetailsFileRequest(0, 1)), file.slice(0, 50));
    assert.ok(band.requests.every((r) => r.encrypted));
    link.close();
  });

  it('returns an empty file and still completes when the band has no data', async () => {
    const { band, link } = setup({ file: new Uint8Array(0) });
    assert.equal((await downloadFile(link, sleepDetailsFileRequest(0, 1))).length, 0);
    assert.deepEqual(band.requests.map((r) => r.commandId), [0x01, 0x06]);
    link.close();
  });

  it('fails on an error status even when metadata is present', async () => {
    const { link } = setup({
      file,
      initReply: [
        { tag: 0x03, value: tlvValue.u8(FILE_ID) },
        { tag: 0x04, value: tlvValue.u32(0xffffffff) },
        { tag: 0x7f, value: tlvValue.u32(100_004) },
      ],
    });
    await assert.rejects(downloadFile(link, sleepDetailsFileRequest(0, 1)), { code: 'FILE_DOWNLOAD', message: /status 100004/ });
    link.close();
  });

  it('fails instead of corrupting the file when a chunk arrives at the wrong offset', async () => {
    const { link } = setup({ file, tamper: (chunk) => chunk.offset === 300 && (chunk.offset = 400) });
    await assert.rejects(downloadFile(link, sleepDetailsFileRequest(0, 1)), { code: 'FILE_DOWNLOAD', message: /offset 400, expected 300/ });
    link.close();
  });

  it('times out when no chunk arrives', async () => {
    const { link } = setup({ file, silent: true, timeoutSeconds: 1 });
    await assert.rejects(downloadFile(link, sleepDetailsFileRequest(0, 1)), { code: 'TIMEOUT' });
    link.close();
  });
});
