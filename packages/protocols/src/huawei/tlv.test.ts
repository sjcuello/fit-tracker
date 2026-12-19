// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hex, varIntVectors } from './__fixtures__/gadgetbridge-vectors.ts';
import {
  HuaweiCodecError,
  decodeVarInt,
  encodeVarInt,
  getBool,
  getBytes,
  getNested,
  getString,
  getUint,
  parseTlv,
  serializeTlv,
  tlvValue,
} from './index.ts';

const codecError = (code: string) => (error: unknown) => error instanceof HuaweiCodecError && error.code === code;

describe('VarInt', () => {
  for (const [value, encoded] of varIntVectors) {
    it(`encodes and decodes ${value} as ${encoded} (Gadgetbridge TestVarInt)`, () => {
      assert.deepEqual(encodeVarInt(value), hex(encoded));
      assert.deepEqual(decodeVarInt(hex(encoded), 0), { value, size: hex(encoded).length });
    });
  }

  it('decodes at an offset', () => {
    assert.deepEqual(decodeVarInt(hex('00 83 4c'), 1), { value: 460, size: 2 });
  });

  it('rejects a truncated VarInt', () => {
    assert.throws(() => decodeVarInt(hex('83'), 0), codecError('MALFORMED_VARINT'));
  });

  it('rejects a VarInt longer than 4 bytes', () => {
    assert.throws(() => decodeVarInt(hex('81 80 80 80 00'), 0), codecError('MALFORMED_VARINT'));
  });

  it('rejects values it cannot encode', () => {
    assert.throws(() => encodeVarInt(-1), codecError('VALUE_OUT_OF_RANGE'));
    assert.throws(() => encodeVarInt(2 ** 28), codecError('VALUE_OUT_OF_RANGE'));
  });
});

describe('TLV', () => {
  it('serializes empty and repeated tags (TestHuaweiTLV.testSerialize)', () => {
    assert.deepEqual(serializeTlv([]), new Uint8Array(0));
    assert.deepEqual(serializeTlv([{ tag: 1, value: hex('') }, { tag: 1, value: hex('42') }]), hex('01 00 01 01 42'));
  });

  it('encodes values like HuaweiTLV.put', () => {
    assert.deepEqual(tlvValue.u16(0x1337), hex('13 37'));
    assert.deepEqual(tlvValue.u32(0x05060708), hex('05 06 07 08'));
    assert.deepEqual(tlvValue.bool(true), hex('01'));
    assert.deepEqual(tlvValue.string('Hello world!'), hex('48 65 6c 6c 6f 20 77 6f 72 6c 64 21'));
    assert.deepEqual(tlvValue.nested([{ tag: 1, value: tlvValue.u16(0x1337) }]), hex('01 02 13 37'));
  });

  it('parses single and multi-byte values (TestHuaweiTLV.testParse*)', () => {
    assert.deepEqual(parseTlv(hex('')), []);
    assert.deepEqual(parseTlv(hex('01 01 01')), [{ tag: 1, value: hex('01') }]);
    assert.deepEqual(parseTlv(hex('01 04 de ad be ef')), [{ tag: 1, value: hex('de ad be ef') }]);
  });

  it('parses a sub-range (TestHuaweiTLV.testParseOffsetLength)', () => {
    assert.deepEqual(parseTlv(hex('90 90 90 01 00'), 3, 2), [{ tag: 1, value: hex('') }]);
  });

  it('parses a length that needs a two-byte VarInt', () => {
    const value = new Uint8Array(200).fill(7);
    assert.deepEqual(parseTlv(serializeTlv([{ tag: 9, value }])), [{ tag: 9, value }]);
  });

  it('ignores a trailing null byte', () => {
    assert.deepEqual(parseTlv(hex('01 01 05 00')), [{ tag: 1, value: hex('05') }]);
  });

  it('rejects malformed input instead of reading out of range', () => {
    assert.throws(() => parseTlv(hex('01 01')), codecError('MALFORMED_TLV'));
    assert.throws(() => parseTlv(hex(''), 1, 1), codecError('MALFORMED_TLV'));
    assert.throws(() => parseTlv(hex('01 05 aa'), 0, 3), codecError('MALFORMED_TLV'));
    // The VarInt may not borrow bytes past the declared length.
    assert.throws(() => parseTlv(hex('01 81 00'), 0, 2), codecError('MALFORMED_VARINT'));
  });

  it('reads values and reports absent tags as undefined, never 0', () => {
    const tlv = parseTlv(serializeTlv([
      { tag: 1, value: tlvValue.u16(0x1337) },
      { tag: 2, value: tlvValue.bool(false) },
      { tag: 3, value: tlvValue.string('band') },
      { tag: 4, value: tlvValue.nested([{ tag: 5, value: tlvValue.u8(9) }]) },
      { tag: 7, value: hex('00 01 86 a0') },
    ]));
    assert.equal(getUint(tlv, 1), 0x1337);
    assert.equal(getUint(tlv, 7), 0x186a0);
    assert.equal(getBool(tlv, 2), false);
    assert.equal(getString(tlv, 3), 'band');
    assert.deepEqual(getNested(tlv, 4), [{ tag: 5, value: hex('09') }]);
    assert.equal(getBytes(tlv, 0x42), undefined);
    assert.equal(getUint(tlv, 0x42), undefined);
    assert.equal(getBool(tlv, 0x42), undefined);
  });

  it('rejects integers wider than 4 bytes', () => {
    assert.throws(() => getUint([{ tag: 1, value: new Uint8Array(8) }], 1), codecError('VALUE_OUT_OF_RANGE'));
  });
});
