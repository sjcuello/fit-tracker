import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRri, rriFileRequest } from './stress.ts';

function rri(version: number, entries: [number, number, number, number][]): Uint8Array {
  const data = new Uint8Array(48 + 66 * entries.length);
  const view = new DataView(data.buffer);
  view.setUint16(10, version);
  entries.forEach(([start, end, score, level], i) => {
    const at = 48 + 66 * i;
    view.setUint32(at, start);
    view.setUint32(at + 4, end);
    view.setUint32(at + 8, 7);
    view.setUint8(at + 12, score);
    view.setUint8(at + 13, level);
  });
  return data;
}

test('parseRri reads version 3 entries sorted by end, skipping empty ones', () => {
  const file = parseRri(rri(3, [[200, 260, 40, 2], [0, 0, 0, 0], [100, 160, 25, 1]]));
  assert.deepEqual(file, {
    version: 3,
    entries: [
      { startTime: 100, endTime: 160, algorithm: 7, score: 25, level: 1 },
      { startTime: 200, endTime: 260, algorithm: 7, score: 40, level: 2 },
    ],
  });
});

test('parseRri leaves unknown versions and short files unread', () => {
  assert.deepEqual(parseRri(rri(4, [[100, 160, 25, 1]])), { version: 4, entries: [] });
  assert.equal(parseRri(new Uint8Array(10)), undefined);
  assert.equal(rriFileRequest(1, 2).filename, 'rrisqi_data.bin');
});
