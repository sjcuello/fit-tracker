import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goalRequest, parseGoals } from './goals.ts';
import { parseTlv, serializeTlv } from './tlv.ts';

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');
const str = (s: string) => Buffer.from(s).toString('hex');

// The 0x84 item the Band 10 sent when its calorie goal was changed to 340 kcal on it (29/12 16:45:59).
const item = '8417050435a7f647060101070c01046b340df6020400053020';
const header = (from: string, to: string) => `01${from.length.toString(16).padStart(2, '0')}${str(from)}02${to.length.toString(16).padStart(2, '0')}${str(to)}`;

test('parses the goal the band pushes, calories back in kcal', () => {
  const tlv = parseTlv(Buffer.from(`${header('in.huawei.motion', 'hw.sport.config')}8319${item}`, 'hex'));
  assert.deepEqual(parseGoals(tlv), [{ kind: 'calories', value: 340, at: 0x6b340df6 * 1000 }]);
});

test('set is the same item, from the phone', () => {
  assert.equal(hex(serializeTlv(goalRequest('calories', 340, 0x6b340df6 * 1000))), `${header('hw.sport.config', 'in.huawei.motion')}8319${item}`);
});

test('a message from another package has no goals', () => {
  const tlv = parseTlv(Buffer.from(`010e${str('featureManager')}`, 'hex'));
  assert.deepEqual(parseGoals(tlv), []);
});
