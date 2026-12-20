import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getUint,
  serializeTlv,
  tlvValue,
  type FileLink,
  type Tlv,
} from '@fit-tracker/protocols/huawei';

import { readBand } from './band-reading.ts';
import { migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { getCursor, saveStepSamples, upsertDevice } from './repositories.ts';

const DEVICE = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
const HOUR = 3600;
const DAY = 24 * HOUR;
const NOW = 1_766_000_040; // a whole minute
const SLEEP = new Uint8Array(32);
SLEEP[17] = 1 << 7; // capability 143

const concat = (...parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts));

/** A night without stages: sleep score 80. */
function sleepFile(start: number, end: number): Uint8Array {
  const field = serializeTlv([
    { tag: 0x03, value: tlvValue.u32(700_013_452) },
    { tag: 0x04, value: tlvValue.u8(1) },
    { tag: 0x05, value: tlvValue.u8(80) },
  ]);
  const inner = serializeTlv([{ tag: 0x82, value: field }]);
  const summary = serializeTlv([{ tag: 0x81, value: inner }]);
  return concat(
    new Uint8Array(32),
    tlvValue.u32(start),
    tlvValue.u32(end),
    Uint8Array.of(1, 2),
    tlvValue.u16(summary.length),
    tlvValue.u32(0),
    new Uint8Array(16),
    summary,
  );
}

/** A band with one measured minute per entry of `recorded` (Unix seconds → steps). */
function fakeBand(recorded: Map<number, number>) {
  const band = {
    stepWindows: [] as [number, number][],
    sleepWindows: [] as [number, number][],
    /** Reply of the sleep request: a file, or the status of a refusal. */
    sleep: new Uint8Array(0) as Uint8Array | number,
    failOnWindow: 0,
    malformed: false,
  };
  let listing: [number, number][] = [];
  const listeners = new Set<Parameters<FileLink['onUnsolicited']>[0]>();
  const range = (tlv: Tlv, a: number, b: number): [number, number] => [
    getUint(tlv, a)!,
    getUint(tlv, b)!,
  ];
  const link: FileLink = {
    exchange: async ({ serviceId, commandId, tlv }) => {
      if (serviceId === 0x07 && commandId === 0x0a) {
        const window = range(tlv, 0x03, 0x04);
        band.stepWindows.push(window);
        if (band.stepWindows.length === band.failOnWindow)
          throw new Error('Disconnected');
        listing = [...recorded].filter(
          ([at]) => at >= window[0] && at < window[1],
        );
        return [
          {
            tag: 0x81,
            value: serializeTlv([
              { tag: 0x02, value: tlvValue.u16(listing.length) },
            ]),
          },
        ];
      }
      if (serviceId === 0x07) {
        const request = tlv[0]!.value;
        const index = (request[2]! << 8) | request[3]!;
        const [at, steps] = listing[index]!;
        const data = band.malformed
          ? Uint8Array.of(0x02)
          : concat(Uint8Array.of(0x02), tlvValue.u16(steps));
        const minute = serializeTlv([
          { tag: 0x05, value: tlvValue.u8(0) },
          { tag: 0x06, value: data },
        ]);
        return [
          {
            tag: 0x81,
            value: serializeTlv([
              { tag: 0x02, value: tlvValue.u16(index) },
              { tag: 0x03, value: tlvValue.u32(at) },
              { tag: 0x84, value: minute },
            ]),
          },
        ];
      }
      if (commandId === 0x01) {
        band.sleepWindows.push(range(tlv, 0x05, 0x06));
        if (typeof band.sleep === 'number')
          return [{ tag: 0x7f, value: tlvValue.u32(band.sleep) }];
        return [
          { tag: 0x03, value: tlvValue.u8(7) },
          { tag: 0x04, value: tlvValue.u32(band.sleep.length) },
        ];
      }
      return [
        { tag: 0x01, value: tlvValue.u8(7) },
        { tag: 0x04, value: tlvValue.u32(4096) },
      ];
    },
    send: async ({ commandId }) => {
      if (commandId !== 0x04) return;
      const payload = concat(
        Uint8Array.of(7, 0, 0, 0, 0, 0),
        band.sleep as Uint8Array,
      );
      for (const listener of listeners)
        listener({
          kind: 'raw',
          serviceId: 0x2c,
          commandId: 0x05,
          payload,
          encrypted: true,
        });
    },
    onUnsolicited: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { band, link };
}

async function setup(recorded = new Map<number, number>()) {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: DEVICE, address: 'AA' }, 1);
  const { band, link } = fakeBand(recorded);
  const read = (now = NOW, expandCapabilities = SLEEP) =>
    readBand(db, DEVICE, link, {
      expandCapabilities,
      timezone: 'America/Argentina/Cordoba',
      now,
    });
  const total = async () => {
    const [row] = await db.all<{ minutes: number; steps: number | null }>(
      'SELECT count(*) AS minutes, sum(steps) AS steps FROM minute_metrics',
    );
    return row;
  };
  return { db, band, read, total };
}

test('the first reading goes back 7 days, a day at a time', async () => {
  const recorded = new Map([
    [NOW - 8 * DAY, 1],
    [NOW - 6 * DAY, 20],
    [NOW - 60, 300],
  ]);
  const { db, band, read, total } = await setup(recorded);
  const reading = await read();
  assert.equal(band.stepWindows.length, 7);
  assert.equal(band.stepWindows[0]![0], NOW - 7 * DAY);
  for (const [i, [start]] of band.stepWindows.slice(1).entries())
    assert.equal(start, band.stepWindows[i]![1], 'no hole between windows');
  assert.equal(band.stepWindows.at(-1)![1], NOW);
  assert.deepEqual(
    { saved: reading.saved, minutes: reading.minutes },
    { saved: 2, minutes: 2 },
  );
  assert.deepEqual({ ...(await total()) }, { minutes: 2, steps: 320 });
  assert.equal(await getCursor(db, DEVICE, 'steps'), NOW * 1000);
});

test('later readings overlap two hours: a minute that grew is corrected, not repeated', async () => {
  const recorded = new Map([[NOW - 60, 5]]);
  const { band, read, total } = await setup(recorded);
  await read();
  recorded.set(NOW - 60, 9).set(NOW + 30 * 60, 4);
  band.stepWindows.length = 0;
  assert.equal((await read(NOW + HOUR)).saved, 2);
  assert.deepEqual(band.stepWindows, [[NOW - 2 * HOUR, NOW + HOUR]]);
  assert.deepEqual({ ...(await total()) }, { minutes: 2, steps: 13 });
  assert.equal((await read(NOW + HOUR)).saved, 0);
});

test('a phone away for three days recovers them; after ten, only the last seven', async () => {
  const { db, band, read } = await setup();
  await saveStepSamples(db, DEVICE, [], NOW - 3 * DAY);
  await read();
  assert.equal(band.stepWindows[0]![0], NOW - 3 * DAY - 2 * HOUR);
  band.stepWindows.length = 0;
  await read(NOW + 10 * DAY);
  assert.equal(band.stepWindows[0]![0], NOW + 3 * DAY);
});

test('an interrupted reading keeps what it got and goes on from there', async () => {
  const recorded = new Map([
    [NOW - 6 * DAY - HOUR, 10],
    [NOW - 60, 20],
  ]);
  const { band, read, total } = await setup(recorded);
  band.failOnWindow = 3;
  await assert.rejects(read(), /Disconnected/);
  assert.deepEqual({ ...(await total()) }, { minutes: 1, steps: 10 });
  band.failOnWindow = 0;
  band.stepWindows.length = 0;
  await read();
  assert.equal(band.stepWindows[0]![0], NOW - 5 * DAY - 2 * HOUR);
  assert.deepEqual({ ...(await total()) }, { minutes: 2, steps: 30 });
});

test('sleep that cannot be read does not lose the steps, and is asked again', async () => {
  const { db, band, read, total } = await setup(new Map([[NOW - 60, 7]]));
  band.sleep = 144_001;
  assert.match((await read()).sleepError!, /144001/);
  assert.equal((await total())!.minutes, 1);
  assert.equal(await getCursor(db, DEVICE, 'sleep'), undefined);

  const end = NOW - 5 * HOUR;
  band.sleep = sleepFile(end - 8 * HOUR, end);
  const reading = await read();
  assert.equal(reading.sleepError, undefined);
  assert.equal(reading.nights.length, 1);
  assert.equal(await getCursor(db, DEVICE, 'sleep'), end * 1000);
  // Asked since 7 days ago while there is no night, then the last two days.
  await read();
  assert.deepEqual(
    band.sleepWindows.map(([start]) => NOW - start),
    [7 * DAY, 7 * DAY, 2 * DAY],
  );
  assert.equal(
    (await db.all('SELECT id FROM sleep_sessions')).length,
    1,
    'the same night is stored once',
  );
});

test('a band without the sleep dictionary is not asked for it', async () => {
  const { band, read } = await setup();
  assert.ok((await read(NOW, new Uint8Array(32))).sleepError);
  assert.equal(band.sleepWindows.length, 0);
});

test('malformed minutes are counted, not stored', async () => {
  const { band, read, total } = await setup(new Map([[NOW - 60, 7]]));
  band.malformed = true;
  const { minutes, malformed, saved } = await read();
  assert.deepEqual([minutes, malformed, saved], [1, 1, 0]);
  assert.equal((await total())!.minutes, 0);
});
