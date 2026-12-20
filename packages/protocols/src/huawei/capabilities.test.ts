// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  batteryMultiOnly,
  batterySingle,
  hex,
  productInfoResponse,
  supportedCommandsBad02,
  supportedCommandsBad04,
  supportedCommandsInner,
  supportedCommandsRequest,
  supportedCommandsResponse,
  supportedServicesBitmap,
  supportedServicesRequest as supportedServicesRequestFrame,
  supportedServicesResponse,
  supportedServicesResponseBad,
} from './__fixtures__/gadgetbridge-vectors.ts';
import { decodeZeroIv, encodeZeroIv as encode } from './__fixtures__/zero-iv.ts';
import {
  discoverCapabilities,
  batteryPercent,
  getBytes,
  hasExpandCapability,
  parseBatteryLevel,
  parseProductInfo,
  parseSupportedCommands,
  parseSupportedServices,
  serializeTlv,
  supportedCommandsRequests,
  supportedServicesRequest,
  supportsCommand,
  type AuthRequest,
  type Tlv,
  type TlvEntry,
} from './index.ts';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const decode = decodeZeroIv;
const encodeZeroIv = (commandId: number, tlv: Tlv) => encode(0x01, commandId, tlv);

describe('SupportedServices (TestDeviceConfig vectors)', () => {
  it('serializes the request identically to Gadgetbridge', async () => {
    assert.deepEqual(await encodeZeroIv(0x02, supportedServicesRequest(range(0x01, 0x35))), [supportedServicesRequestFrame]);
  });

  it('parses the response bitmap and keeps service 0x01', async () => {
    const tlv = await decode(supportedServicesResponse);
    assert.deepEqual(getBytes(tlv, 0x02), supportedServicesBitmap);
    const requested = range(0x01, 0x35);
    const expected = [0x01, ...requested.filter((_, i) => supportedServicesBitmap[i] === 1)];
    assert.deepEqual(parseSupportedServices(tlv, requested), expected);
  });

  it('rejects a response without the bitmap', async () => {
    assert.throws(() => parseSupportedServices([]), { code: 'MALFORMED_TLV' });
    await assert.rejects(async () => parseSupportedServices(await decode(supportedServicesResponseBad)));
  });
});

describe('SupportedCommands (TestDeviceConfig vectors)', () => {
  it('serializes a batch identically to Gadgetbridge', async () => {
    const [batch] = supportedCommandsRequests([0x01, 0x02, 0x04], 0xf4);
    assert.deepEqual(await encodeZeroIv(0x03, batch!), [supportedCommandsRequest]);
  });

  it('decodes the bitmaps over the command table', async () => {
    const tlv = await decode(supportedCommandsResponse);
    assert.deepEqual(getBytes(tlv, 0x81), supportedCommandsInner);
    const commands = parseSupportedCommands(tlv);
    assert.deepEqual(
      [...commands],
      [
        [0x01, [0x04, 0x07, 0x08, 0x09, 0x0a, 0x0d, 0x0e, 0x11, 0x12, 0x13, 0x1b, 0x1d, 0x21, 0x22]],
        [0x02, [0x01, 0x04, 0x05, 0x06, 0x08]],
        [0x04, [0x01]],
      ],
    );
  });

  it('rejects the malformed responses of Gadgetbridge', async () => {
    for (const frame of [supportedCommandsBad02, supportedCommandsBad04]) {
      await assert.rejects(async () => parseSupportedCommands(await decode(frame)));
    }
  });

  it('rejects a bitmap longer than the table', () => {
    const inner = serializeTlv([
      { tag: 0x02, value: Uint8Array.of(0x04) },
      { tag: 0x04, value: Uint8Array.of(1, 1) },
    ]);
    assert.throws(() => parseSupportedCommands([{ tag: 0x81, value: inner }]), { code: 'VALUE_OUT_OF_RANGE' });
  });

  it('splits into batches that fit the slice size and skips services without table', () => {
    const batches = supportedCommandsRequests([0x01, 0x07, 0x17, 0x0e, 0x24], 0x60);
    assert.ok(batches.length > 1);
    const services = batches.flatMap((b) => {
      const inner = b[0]!.value;
      assert.ok(inner.length <= 0x60 - 32);
      return [...inner].filter((_, i, all) => all[i - 2] === 0x02 && all[i - 1] === 0x01);
    });
    assert.deepEqual(services, [0x01, 0x07, 0x17, 0x24]);
    assert.throws(() => supportedCommandsRequests([0x01], 0x30), { code: 'VALUE_OUT_OF_RANGE' });
  });
});

describe('ProductInfo, battery and expand capabilities', () => {
  it('parses ProductInfo (TestDeviceConfig vector)', async () => {
    const info = parseProductInfo(await decode(productInfoResponse));
    assert.equal(info.hardwareVersion, 'NA');
    assert.equal(info.softwareVersion, '1.0.10.78');
    assert.equal(info.productModel, 'Crius');
  });

  it('parses a single battery level and the multi-level-only form (Band 10)', async () => {
    assert.equal(parseBatteryLevel(await decode(batterySingle)).level, 0x50);
    const multi = parseBatteryLevel(await decode(batteryMultiOnly));
    assert.equal(multi.level, undefined);
    assert.deepEqual(multi.multiLevel, hex('64 63'));
  });

  it('gives the battery percentage from either form and refuses what is not one', async () => {
    assert.equal(batteryPercent(parseBatteryLevel(await decode(batterySingle))), 80);
    assert.equal(batteryPercent(parseBatteryLevel(await decode(batteryMultiOnly))), 100);
    assert.equal(batteryPercent({}), undefined);
    assert.equal(batteryPercent({ level: 0xff }), undefined);
  });

  it('reads expand capability bits like HuaweiState', () => {
    const bitmap = Uint8Array.of(0b0000_0101, 0b1000_0000);
    assert.deepEqual([0, 1, 2, 15, 16, -1].map((n) => hasExpandCapability(bitmap, n)), [true, false, true, true, false, false]);
    assert.equal(hasExpandCapability(undefined, 0), false);
  });
});

describe('discoverCapabilities against a simulated band', () => {
  it('chains services → commands → expand capabilities and only reads', async () => {
    const sent: AuthRequest[] = [];
    const exchange = async (req: AuthRequest): Promise<Tlv> => {
      sent.push(req);
      if (req.commandId === 0x02) {
        const requested = [...req.tlv[0]!.value];
        return [{ tag: 0x02, value: Uint8Array.from(requested, (s) => (s === 0x07 || s === 0x08 ? 1 : 0)) }];
      }
      if (req.commandId === 0x03) {
        const inner: TlvEntry[] = [];
        for (const service of [0x01, 0x07, 0x08]) {
          const flags = service === 0x01 ? Array.from({ length: 30 }, (_, i) => (i === 28 ? 1 : 0)) : [1];
          inner.push({ tag: 0x02, value: Uint8Array.of(service) }, { tag: 0x04, value: Uint8Array.from(flags) });
        }
        return [{ tag: 0x81, value: serializeTlv(inner) }];
      }
      return [{ tag: 0x01, value: Uint8Array.of(0x01) }];
    };
    const caps = await discoverCapabilities(exchange, 0xf4);
    assert.deepEqual(caps.services, [0x01, 0x07, 0x08]);
    assert.ok(supportsCommand(caps, 0x01, 0x37));
    assert.ok(hasExpandCapability(caps.expandCapabilities, 0));
    assert.deepEqual(
      sent.map((r) => [r.serviceId, r.commandId]),
      [
        [0x01, 0x02],
        [0x01, 0x03],
        [0x01, 0x37],
      ],
    );
  });
});
