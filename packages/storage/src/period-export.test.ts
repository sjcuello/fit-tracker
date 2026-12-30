import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { csvLine, exportCounts, periodExport, periodName, type ExportFile } from './period-export.ts';
import { HUAWEI_SOURCE, saveSleepSession, saveStepSamples, saveStressEntries, upsertDevice } from './repositories.ts';

// Local midnights, as the app builds them: the tests hold in any zone.
const day = (d: number) => new Date(2026, 11, d).getTime();
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const seconds = (t: number) => t / 1000;

async function setup() {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: 'dev-1', address: 'AA:BB:CC:DD:EE:FF', model: 'Band 10' }, 1);
  await saveStepSamples(
    db,
    'dev-1',
    [
      // The 28th: stress 20 and 40 and a minute measured at 0 steps without SpO2.
      { timestamp: seconds(at(28, 9)), steps: 0, heartRate: 70, unknown: [] },
      { timestamp: seconds(at(28, 9, 1)), steps: 12, spo2: 97, unknown: [] },
      { timestamp: seconds(at(29, 10)), steps: 5, unknown: [] },
    ],
    seconds(at(30, 0)),
    1,
  );
  const stress = (score: number, end: number) => ({ startTime: seconds(end) - 60, endTime: seconds(end), algorithm: 8021, score, level: 2 });
  await saveStressEntries(db, 'dev-1', [stress(20, at(28, 9)), stress(40, at(28, 9, 1)), stress(30, at(29, 10))], seconds(at(30, 0)), 1);
  // From the 27th at 23:40 to the 28th at 7:10: it belongs to the 28th, with its stages of the 27th.
  await saveSleepSession(
    db,
    'dev-1',
    {
      recordStart: seconds(at(27, 23, 40)),
      recordEnd: seconds(at(28, 7, 10)),
      timezone: 'America/Argentina/Cordoba',
      summary: { avgHrv: 48.54 },
      segments: [
        { start: seconds(at(27, 23, 40)), end: seconds(at(28, 1)), stage: 'light', code: 1 },
        { start: seconds(at(28, 1)), end: seconds(at(28, 7, 10)), stage: 'deep', code: 2 },
      ],
    },
    1,
  );
  return db;
}

const read = async (f: ExportFile) => {
  let text = '';
  for await (const chunk of f.chunks()) text += chunk;
  return text.replace('\uFEFF', '').trim().split('\r\n');
};
const fileOf = (files: ExportFile[], base: string) => files.find(f => f.name.startsWith(`${base} `))!;

test('a CSV line leaves absent cells empty, keeps 0 and quotes what needs it', () => {
  assert.equal(csvLine(['a', 0, null, undefined, 'x, "y"']), 'a,0,,,"x, ""y"""\r\n');
});

test('the period names every file and counts what it holds', async () => {
  const db = await setup();
  const period = { from: day(28), until: day(30) };
  assert.equal(periodName(period), '2026-12-28 a 2026-12-29');
  assert.equal(periodName({ from: day(28), until: day(29) }), '2026-12-28');
  const files = periodExport(db, 'dev-1', HUAWEI_SOURCE, period, { now: day(31), goals: [] });
  assert.ok(files.every(f => f.name.includes('2026-12-28 a 2026-12-29')));
  assert.deepEqual(await exportCounts(db, 'dev-1', HUAWEI_SOURCE, period), { days: 2, minutes: 3, nights: 1, workouts: 0 });
});

test('minutes keep a measured 0 and leave SpO2 empty when it was not measured', async () => {
  const db = await setup();
  const files = periodExport(db, 'dev-1', HUAWEI_SOURCE, { from: day(28), until: day(29) }, { now: day(31), goals: [] });
  const [header, first] = await read(fileOf(files, 'minutos'));
  assert.equal(header, 'hora_local,utc,pasos,calorias_cal,distancia_raw,fc_lpm,spo2_pct,estres');
  assert.match(first!, /^2026-12-28 09:00,[^,]+,0,,,70,,20$/);
});

test('a night that started the day before comes whole on the day it ended', async () => {
  const db = await setup();
  const files = periodExport(db, 'dev-1', HUAWEI_SOURCE, { from: day(28), until: day(29) }, { now: day(31), goals: [] });
  const [, night] = await read(fileOf(files, 'noches'));
  assert.match(night!, /^2026-12-28,2026-12-27 23:40,2026-12-28 07:10,/);
  assert.match(night!, /,450,,48\.5,/);
  const [, light, deep] = await read(fileOf(files, 'etapas-sueno'));
  assert.match(light!, /^2026-12-28,2026-12-27 23:40,2026-12-28 01:00,.*,ligero,80$/);
  assert.match(deep!, /,profundo,370$/);
  assert.equal((await read(fileOf(files, 'noches'))).length, 2);
});

test('the daily summary averages every reading and adds the basal only with the band calories', async () => {
  const db = await setup();
  const files = periodExport(db, 'dev-1', HUAWEI_SOURCE, { from: day(28), until: day(30) }, { now: day(31), basalKcalPerDay: 1739, goals: [] });
  const [header, d28, d29] = await read(fileOf(files, 'resumen-diario'));
  const cells = (line: string) => Object.fromEntries(header!.split(',').map((h, i) => [h, line.split(',')[i]]));
  assert.deepEqual(
    [cells(d28!).pasos, cells(d28!).estres_promedio, cells(d28!).spo2_min_pct, cells(d28!).sueno_min, cells(d28!).dia_en_curso],
    ['12', '30', '97', '450', 'no'],
  );
  // No calories from the band: the basal is known, the total is not.
  assert.deepEqual([cells(d28!).kcal_basal_estimada, cells(d28!).kcal_total_estimada, cells(d28!).kcal_actividad], ['1739', '', '']);
  assert.deepEqual([cells(d29!).estres_promedio, cells(d29!).sueno_min], ['30', '']);
});

test('goals after the period stay out', async () => {
  const db = await setup();
  const goals = [
    { name: 'Calorías', unit: 'kcal', value: 340, at: at(20, 16) },
    { name: 'Calorías', unit: 'kcal', value: 350, at: at(30, 16) },
  ];
  const files = periodExport(db, 'dev-1', HUAWEI_SOURCE, { from: day(28), until: day(30) }, { now: day(31), goals });
  const lines = await read(fileOf(files, 'objetivos'));
  assert.equal(lines.length, 2);
  assert.match(lines[1]!, /^2026-12-20 16:00,.*,Calorías,340,kcal$/);
});
