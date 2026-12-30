// A period of this phone's data as CSV files a person (or an assistant they give them to) can read without this app
// (openspec/changes/app-export-ranges). Days are local midnights; an empty cell is a value that was not measured, never
// 0. Each file comes in chunks, one day at a time, so a long period never sits whole in memory.

import { kcal, workoutName } from '@fit-tracker/contracts';

import type { SqlDatabase } from './database.ts';
import { mean, summarizeDay } from './day-summary.ts';
import { readHours, type Source } from './repositories.ts';
import { readWorkouts } from './workouts.ts';

export type Cell = string | number | null | undefined;

/** Excel needs it to read the accents as UTF-8. */
const BOM = '\uFEFF';

/** One RFC 4180 line: absent is an empty cell; a cell with a comma, a quote or a line break goes quoted. */
export function csvLine(cells: readonly Cell[]): string {
  const cell = (c: Cell) => {
    if (c === null || c === undefined) return '';
    const text = String(c);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `${cells.map(cell).join(',')}\r\n`;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** "2026-12-30", in the phone's zone. */
export const localDate = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** "2026-12-30 07:15", in the phone's zone. */
export const localTime = (t: number) => `${localDate(t)} ${pad(new Date(t).getHours())}:${pad(new Date(t).getMinutes())}`;
const utc = (t: number) => new Date(t).toISOString();
const nextDay = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};
const oneDecimal = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
const yesNo = (b: boolean) => (b ? 'sí' : 'no');

/** Local midnights: [from, until). */
export interface ExportPeriod {
  from: number;
  until: number;
}

export interface ExportGoal {
  name: string;
  unit: string;
  value: number;
  at: number;
}

export interface ExportOptions {
  now: number;
  /** Mifflin-St Jeor of the profile, when it is complete. */
  basalKcalPerDay?: number;
  /** Every change of every goal known; the ones after the period stay out. */
  goals: readonly ExportGoal[];
}

export interface ExportFile {
  name: string;
  chunks: () => AsyncGenerator<string>;
}

const dayStarts = (p: ExportPeriod) => {
  const days: number[] = [];
  for (let d = p.from; d < p.until; d = nextDay(d)) days.push(d);
  return days;
};

/** "2026-12-01 a 2026-12-30", or one date for one day. */
export function periodName(p: ExportPeriod): string {
  const days = dayStarts(p);
  const first = localDate(days[0] ?? p.from);
  const last = localDate(days.at(-1) ?? p.from);
  return first === last ? first : `${first} a ${last}`;
}

export interface ExportCounts {
  days: number;
  minutes: number;
  nights: number;
  workouts: number;
}

/** What a period holds, counted before writing it. */
export async function exportCounts(db: SqlDatabase, deviceId: string, source: Source, p: ExportPeriod): Promise<ExportCounts> {
  const count = async (sql: string) => (await db.all<{ n: number }>(sql, [deviceId, source, p.from, p.until]))[0]?.n ?? 0;
  return {
    days: dayStarts(p).length,
    minutes: await count('SELECT count(*) AS n FROM minute_metrics WHERE device_id = ? AND source = ? AND bucket_start >= ? AND bucket_start < ?'),
    nights: await count('SELECT count(*) AS n FROM sleep_sessions WHERE device_id = ? AND source = ? AND end_at >= ? AND end_at < ?'),
    workouts: await count('SELECT count(*) AS n FROM workouts WHERE device_id = ? AND source = ? AND start_at >= ? AND start_at < ?'),
  };
}

const STAGES: Record<string, string> = { light: 'ligero', deep: 'profundo', rem: 'rem', awake: 'despierto', nap: 'siesta', unknown: 'sin_dato' };

/** The files of a period, each named with it: names survive when the files are given to someone one by one. */
export function periodExport(db: SqlDatabase, deviceId: string, source: Source, p: ExportPeriod, o: ExportOptions): ExportFile[] {
  const name = periodName(p);
  const days = dayStarts(p);
  const file = (base: string, extension: string, chunks: () => AsyncGenerator<string>): ExportFile => ({ name: `${base} ${name}.${extension}`, chunks });
  const nights = () =>
    db.all<{
      id: string;
      start_at: number;
      end_at: number;
      timezone: string;
      sleep_score: number | null;
      avg_hrv: number | null;
      min_hrv_baseline: number | null;
      max_hrv_baseline: number | null;
      avg_heart_rate: number | null;
      avg_spo2: number | null;
      avg_breath_rate: number | null;
    }>(
      `SELECT id, start_at, end_at, timezone, sleep_score, avg_hrv, min_hrv_baseline, max_hrv_baseline, avg_heart_rate, avg_spo2, avg_breath_rate
       FROM sleep_sessions WHERE device_id = ? AND source = ? AND end_at >= ? AND end_at < ? ORDER BY start_at`,
      [deviceId, source, p.from, p.until],
    );

  return [
    file('leeme', 'txt', async function* () {
      yield BOM + readme(p, o);
    }),
    file('resumen-diario', 'csv', async function* () {
      yield BOM +
        csvLine([
          'fecha',
          'dia_en_curso',
          'pasos',
          'kcal_actividad',
          'kcal_basal_estimada',
          'kcal_total_estimada',
          'fc_min_lpm',
          'fc_max_lpm',
          'fc_incompleta',
          'estres_promedio',
          'estres_min',
          'estres_max',
          'spo2_promedio_pct',
          'spo2_min_pct',
          'spo2_max_pct',
          'sueno_min',
          'ejercicio_min',
          'entrenamientos',
        ]);
      for (const from of days) {
        const to = nextDay(from);
        const [hours, sleeps, workouts] = await Promise.all([
          readHours(db, deviceId, source, from, to),
          db.all<{ start_at: number; end_at: number }>(
            'SELECT start_at, end_at FROM sleep_sessions WHERE device_id = ? AND source = ? AND end_at >= ? AND end_at < ?',
            [deviceId, source, from, to],
          ),
          readWorkouts(db, deviceId, source, from, to),
        ]);
        const day = summarizeDay(hours, sleeps, workouts, from, to, o.now);
        // The basal of the hours already gone, as in Hoy; a total only with the band's calories.
        const basal = o.basalKcalPerDay === undefined ? undefined : Math.round((o.basalKcalPerDay * (Math.min(to, o.now) - from)) / (to - from));
        const active = day.calories === undefined ? undefined : kcal(day.calories);
        yield csvLine([
          localDate(from),
          yesNo(o.now < to),
          day.steps,
          active,
          basal,
          basal !== undefined && active !== undefined ? basal + active : undefined,
          day.heartMin,
          day.heartMax,
          day.heartMin === undefined ? undefined : yesNo(day.incomplete),
          mean(day.stress),
          day.stress?.min,
          day.stress?.max,
          mean(day.spo2),
          day.spo2?.min,
          day.spo2?.max,
          day.sleep === undefined ? undefined : Math.round(day.sleep / 60_000),
          day.exercise,
          workouts.length,
        ]);
      }
    }),
    file('minutos', 'csv', async function* () {
      yield BOM + csvLine(['hora_local', 'utc', 'pasos', 'calorias_cal', 'distancia_raw', 'fc_lpm', 'spo2_pct', 'estres']);
      for (const from of days) {
        const rows = await db.all<{
          bucket_start: number;
          steps: number | null;
          calories_raw: number | null;
          distance_raw: number | null;
          heart_rate: number | null;
          spo2: number | null;
          stress: number | null;
        }>(
          `SELECT bucket_start, steps, calories_raw, distance_raw, heart_rate, spo2, stress FROM minute_metrics
           WHERE device_id = ? AND source = ? AND bucket_start >= ? AND bucket_start < ? ORDER BY bucket_start`,
          [deviceId, source, from, nextDay(from)],
        );
        if (rows.length)
          yield rows
            .map(r => csvLine([localTime(r.bucket_start), utc(r.bucket_start), r.steps, r.calories_raw, r.distance_raw, r.heart_rate, r.spo2, r.stress]))
            .join('');
      }
    }),
    file('noches', 'csv', async function* () {
      yield BOM +
        csvLine([
          'fecha_despertar',
          'inicio_local',
          'fin_local',
          'inicio_utc',
          'fin_utc',
          'zona',
          'duracion_min',
          'puntaje',
          'hrv_ms',
          'hrv_base_min_ms',
          'hrv_base_max_ms',
          'fc_lpm',
          'spo2_pct',
          'respiraciones_min',
        ]);
      for (const n of await nights())
        yield csvLine([
          localDate(n.end_at),
          localTime(n.start_at),
          localTime(n.end_at),
          utc(n.start_at),
          utc(n.end_at),
          n.timezone,
          Math.round((n.end_at - n.start_at) / 60_000),
          oneDecimal(n.sleep_score),
          oneDecimal(n.avg_hrv),
          oneDecimal(n.min_hrv_baseline),
          oneDecimal(n.max_hrv_baseline),
          oneDecimal(n.avg_heart_rate),
          oneDecimal(n.avg_spo2),
          oneDecimal(n.avg_breath_rate),
        ]);
    }),
    file('etapas-sueno', 'csv', async function* () {
      yield BOM + csvLine(['fecha_despertar', 'inicio_local', 'fin_local', 'inicio_utc', 'fin_utc', 'etapa', 'duracion_min']);
      for (const n of await nights()) {
        const segments = await db.all<{ start_at: number; end_at: number; stage: string }>(
          'SELECT start_at, end_at, stage FROM sleep_segments WHERE session_id = ? ORDER BY seq',
          [n.id],
        );
        yield segments
          .map(s =>
            csvLine([localDate(n.end_at), localTime(s.start_at), localTime(s.end_at), utc(s.start_at), utc(s.end_at), STAGES[s.stage] ?? s.stage, Math.round((s.end_at - s.start_at) / 60_000)]),
          )
          .join('');
      }
    }),
    file('entrenamientos', 'csv', async function* () {
      yield BOM +
        csvLine(['fecha', 'inicio_local', 'fin_local', 'inicio_utc', 'fin_utc', 'tipo', 'codigo', 'duracion_min', 'pasos', 'kcal', 'distancia_m', 'fc_min_lpm', 'fc_max_lpm']);
      for (const w of await readWorkouts(db, deviceId, source, p.from, p.until))
        yield csvLine([
          localDate(w.start_at),
          localTime(w.start_at),
          localTime(w.end_at),
          utc(w.start_at),
          utc(w.end_at),
          workoutName(w.activity_code ?? undefined),
          w.activity_code,
          w.duration_seconds === null ? null : oneDecimal(w.duration_seconds / 60),
          w.steps,
          w.calories_raw,
          w.distance_raw,
          w.min_heart_rate,
          w.max_heart_rate,
        ]);
    }),
    file('objetivos', 'csv', async function* () {
      yield BOM + csvLine(['desde_local', 'desde_utc', 'objetivo', 'valor', 'unidad']);
      for (const g of [...o.goals].filter(g => g.at < p.until).sort((a, b) => a.at - b.at)) yield csvLine([localTime(g.at), utc(g.at), g.name, g.value, g.unit]);
    }),
  ];
}

function readme(p: ExportPeriod, o: ExportOptions): string {
  const days = dayStarts(p);
  const span = days.length === 1 ? `el ${localDate(p.from)}` : `del ${localDate(p.from)} al ${localDate(days.at(-1)!)}`;
  return `fit-tracker: datos de una pulsera Huawei Band 10 guardados en el teléfono.
Período: ${span}, en días de la zona del teléfono (America/Argentina/Cordoba).
Exportado: ${localTime(o.now)} (hora local).${o.now < p.until ? ' El último día estaba en curso.' : ''}

Reglas para leer los archivos
- Una celda vacía es un dato que no se midió o no llegó: nunca significa 0. Un 0 escrito sí se midió.
- Cada hora va en hora local (columnas *_local, hora_local) y en UTC (columnas *_utc, utc).
- Una noche cuenta en el día en que terminó (fecha_despertar); un entrenamiento, en el día en que empezó.
- Los promedios son sobre todas las mediciones del día, no promedios de promedios.
- No es un diagnóstico médico: son lecturas de una pulsera de consumo.

Archivos
- resumen-diario: un día por fila. pasos; kcal_actividad (calorías de la pulsera); kcal_basal_estimada (metabolismo basal de las horas ya pasadas, ecuación de Mifflin-St Jeor con el perfil, ±10 %; vacía sin perfil completo); kcal_total_estimada (basal + actividad); fc_min_lpm y fc_max_lpm (frecuencia cardíaca mínima y máxima); fc_incompleta (sí: un día terminado con FC en menos de 12 horas); estres_* (escala de la pulsera); spo2_* (oxígeno en sangre, %); sueno_min (la noche más larga que terminó ese día); ejercicio_min (minutos de los entrenamientos que empezaron ese día; vacío si alguno no tiene duración); entrenamientos (cuántos).
- minutos: un minuto medido por fila. pasos; calorias_cal (calorías chicas: 1000 = 1 kcal); distancia_raw (unidades de la pulsera, aproximadamente metros: la suma da 1 a 3 % más que su pantalla); fc_lpm; spo2_pct; estres.
- noches: una noche por fila. duracion_min; puntaje (de la pulsera, 0 a 100); hrv_ms (variabilidad del pulso promedio); hrv_base_min_ms y hrv_base_max_ms (línea base de la pulsera); fc_lpm, spo2_pct y respiraciones_min (promedios de la noche).
- etapas-sueno: un tramo por fila: ligero, profundo, rem, despierto, siesta o sin_dato.
- entrenamientos: uno por fila, con tipo (nombre de la pulsera), codigo, duracion_min, pasos, kcal, distancia_m y fc_min_lpm/fc_max_lpm (la pulsera no manda el promedio).
- objetivos: cada valor que tuvo cada objetivo de la pulsera y desde cuándo, hasta el fin del período.

Límites conocidos
- Estrés: escala 1 a 99 de la pulsera (1 a 29 relajado, 30 a 59 normal, 60 a 79 medio, 80 a 99 alto); sale de la variabilidad del pulso.
- SpO2, HRV, respiración y entrenamientos son mediciones experimentales en esta pulsera.
- Las calorías de la pulsera se toman como de actividad (sin el basal) por su tamaño; no hay una prueba física de eso.
`;
}
