// Historial: a week (Monday to Sunday) day by day, or the last five weeks week by week, from this phone's database
// (openspec/changes/history-ui-redesign, history-month-weeks). Missing days stay "sin datos", never 0; averages only
// count days with data, and the day in progress stays out of the daily ones, so it does not pull them down.

import { goalAt, goalStreaks } from '@fit-tracker/algorithms';
import { kcal } from '@fit-tracker/contracts';
import { heartRateCoverage, readHours, readWorkouts, type StoredWorkout } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { storedGoalHistory, type GoalHistory } from './band';
import { Arrow } from './DayPicker';
import { time } from './DayScreen';
import { openLocalDatabase } from './localDatabase';
import { DAY_KINDS, storedDevice } from './syncDay';
import { useTheme } from './theme';
import { Card, Label, LinkRow, Screen, SectionHeader, Segmented, Tiles } from './ui';

const PERIODS = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
] as const;
type Period = (typeof PERIODS)[number]['value'];
const MONTH_WEEKS = 5;

interface DayRow {
  from: number;
  to: number;
  /** Counted back from today, as Hoy takes it; negative for a day still to come. */
  daysAgo: number;
  steps?: number;
  /** Small calories, as the band sends them. */
  calories?: number;
  heartMin?: number;
  heartMax?: number;
  /** Finished day with heart rate in fewer than 12 of its hours. */
  incomplete: boolean;
  /** Longest night that ended that day, in milliseconds. */
  sleep?: number;
  /** Minutes of the workouts that started that day; unknown when one of them has no duration. */
  exercise?: number;
  stress?: Readings;
  spo2?: Readings;
}

/** The band's readings of a span: averages are their sum over their count, never a mean of means. */
interface Readings {
  sum: number;
  count: number;
  min: number;
  max: number;
}

/** The readings of some hours or days together, or undefined when none has any. */
function readings(parts: ({ sum?: number; count: number; min?: number; max?: number } | undefined)[]): Readings | undefined {
  const known = parts.flatMap((p) => (p && p.count > 0 ? [p] : []));
  if (!known.length) return undefined;
  return {
    sum: known.reduce((n, p) => n + p.sum!, 0),
    count: known.reduce((n, p) => n + p.count, 0),
    min: Math.min(...known.map((p) => p.min!)),
    max: Math.max(...known.map((p) => p.max!)),
  };
}
const mean = (r?: Readings) => (r ? Math.round(r.sum / r.count) : undefined);

interface WeekRow {
  from: number;
  to: number;
  /** Weeks back from this one. */
  offset: number;
  /** Its days until today. */
  days: DayRow[];
  /** Per finished day with data (steps, calories) or per night with sleep. */
  steps?: number;
  calories?: number;
  sleep?: number;
  stress?: Readings;
  spo2?: Readings;
}

/** Local midnight `shift` days from today's. */
const midnight = (shift: number) => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + shift).getTime();
};
/** Days from today back to this week's Monday. */
const sinceMonday = () => (new Date().getDay() + 6) % 7;

/**
 * The days of [start, start + count) counted from today (oldest first, days to come included), every day until today
 * since the first known goal or the period, whichever is older, for the streaks, and the first stored minute.
 */
async function loadDays(
  start: number,
  count: number,
  firstGoal: number | undefined,
): Promise<{ rows: DayRow[]; all: DayRow[]; workouts: StoredWorkout[]; first?: number }> {
  const { database, source } = DAY_KINDS.band;
  const db = await openLocalDatabase(database);
  const deviceId = (await storedDevice(db))?.id ?? '';
  const sinceGoal = firstGoal === undefined ? 0 : -Math.ceil((midnight(1) - firstGoal) / 86_400_000) + 1;
  // ponytail: a year of hours at most; read by month if streaks ever go further back.
  const oldest = Math.max(-365, Math.min(start, sinceGoal));
  const from = midnight(oldest);
  const now = Date.now();
  const hours = await readHours(db, deviceId, source, from, now);
  const nights = await db.all<{ start_at: number; end_at: number }>(
    'SELECT start_at, end_at FROM sleep_sessions WHERE device_id = ? AND end_at >= ?',
    [deviceId, from],
  );
  const workouts = await readWorkouts(db, deviceId, source, from, now + 1);
  const [stored] = await db.all<{ first: number | null }>('SELECT min(bucket_start) AS first FROM minute_metrics WHERE device_id = ?', [deviceId]);
  const built = Array.from({ length: Math.max(start + count, 1) - oldest }, (_, i): DayRow => {
    const shift = oldest + i;
    const dayStart = midnight(shift);
    const end = midnight(shift + 1);
    if (shift > 0) return { from: dayStart, to: end, daysAgo: -shift, incomplete: false };
    const inDay = hours.filter((h) => h.start >= dayStart && h.start < end);
    const steps = inDay.filter((h) => h.stepMinutes > 0);
    const heart = inDay.filter((h) => h.heartRateMinutes > 0);
    const calories = inDay.filter((h) => h.calories !== undefined);
    const stress = readings(inDay.map((h) => ({ sum: h.stressSum, count: h.stressCount, min: h.stressMin, max: h.stressMax })));
    const spo2 = readings(inDay.map((h) => ({ sum: h.spo2Sum, count: h.spo2Count, min: h.spo2Min, max: h.spo2Max })));
    const sleep = Math.max(0, ...nights.filter((n) => n.end_at >= dayStart && n.end_at < end).map((n) => n.end_at - n.start_at));
    const trained = workouts.filter((w) => w.start_at >= dayStart && w.start_at < end);
    const exercise =
      trained.some((w) => w.duration_seconds === null) || (!trained.length && !inDay.length)
        ? undefined
        : Math.round(trained.reduce((n, w) => n + w.duration_seconds!, 0) / 60);
    return {
      from: dayStart,
      to: end,
      daysAgo: -shift,
      incomplete: heartRateCoverage(inDay, dayStart, Math.min(end, now), now >= end).incomplete,
      ...(steps.length ? { steps: steps.reduce((n, h) => n + (h.steps ?? 0), 0) } : {}),
      ...(calories.length ? { calories: calories.reduce((n, h) => n + h.calories!, 0) } : {}),
      ...(heart.length
        ? { heartMin: Math.min(...heart.map((h) => h.heartRateMin!)), heartMax: Math.max(...heart.map((h) => h.heartRateMax!)) }
        : {}),
      ...(sleep ? { sleep } : {}),
      ...(exercise === undefined ? {} : { exercise }),
      ...(stress ? { stress } : {}),
      ...(spo2 ? { spo2 } : {}),
    };
  });
  const periodFrom = midnight(start);
  const periodTo = midnight(start + count);
  return {
    rows: built.filter((r) => r.from >= periodFrom && r.from < periodTo),
    all: built.filter((r) => r.daysAgo >= 0),
    workouts: workouts.filter((w) => w.start_at >= periodFrom && w.start_at < periodTo),
    ...(stored?.first == null ? {} : { first: stored.first }),
  };
}

const hm = (ms: number) => `${Math.floor(ms / 3_600_000)} h ${String(Math.round((ms % 3_600_000) / 60_000)).padStart(2, '0')}`;
const CHART_HEIGHT = 100;

const hasData = (r: DayRow) => r.steps !== undefined || r.calories !== undefined || r.heartMin !== undefined || r.sleep !== undefined;
const average = (values: number[]) => values.reduce((n, v) => n + v, 0) / values.length;
const averageOf = (values: (number | undefined)[]) => {
  const known = values.filter((v) => v !== undefined);
  return known.length ? average(known) : undefined;
};
const shortDate = (at: number) => `${new Date(at).getDate()}/${new Date(at).getMonth() + 1}`;

/** Weeks of seven days, oldest first; steps and calories leave today out, as the daily averages do. */
function toWeeks(rows: DayRow[]): WeekRow[] {
  return Array.from({ length: rows.length / 7 }, (_, i) => {
    const week = rows.slice(i * 7, i * 7 + 7);
    const days = week.filter((d) => d.daysAgo >= 0);
    const finished = days.filter((d) => d.daysAgo > 0);
    const steps = averageOf(finished.map((d) => d.steps));
    const calories = averageOf(finished.map((d) => d.calories));
    const sleep = averageOf(days.map((d) => d.sleep));
    const stress = readings(days.map((d) => d.stress));
    const spo2 = readings(days.map((d) => d.spo2));
    return {
      from: week[0].from,
      to: week[6].to,
      offset: i - rows.length / 7 + 1,
      days,
      ...(steps === undefined ? {} : { steps }),
      ...(calories === undefined ? {} : { calories }),
      ...(sleep === undefined ? {} : { sleep }),
      ...(stress ? { stress } : {}),
      ...(spo2 ? { spo2 } : {}),
    };
  });
}

/** "Lunes 28", or "Hoy, en curso". */
function dayTitle(r: DayRow): string {
  if (r.daysAgo === 0) return 'Hoy, en curso';
  const name = new Date(r.from).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' });
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}${r.incomplete ? ' · FC incompleta' : ''}`;
}

/** "302 pasos · 26 kcal · FC 45–94 · sueño 7 h 03": every value says what it is. */
function dayValues(r: DayRow): string {
  if (!hasData(r)) return 'Sin datos';
  return [
    r.steps === undefined ? 'pasos sin datos' : `${r.steps.toLocaleString('es-AR')} pasos`,
    r.calories === undefined ? 'kcal sin datos' : `${kcal(r.calories)} kcal`,
    r.heartMin === undefined ? 'FC sin datos' : `FC ${r.heartMin}–${r.heartMax}`,
    r.sleep ? `sueño ${hm(r.sleep)}` : 'sin sueño',
  ].join(' · ');
}

/** "7 de 7 días · 4.120 pasos/día · 231 kcal/día · sueño 6 h 32". */
function weekValues(w: WeekRow): string {
  const withData = w.days.filter(hasData).length;
  if (!withData) return 'Sin datos';
  return [
    `${withData} de ${w.days.length} ${w.days.length === 1 ? 'día' : 'días'}`,
    w.steps === undefined ? 'pasos sin datos' : `${Math.round(w.steps).toLocaleString('es-AR')} pasos/día`,
    w.calories === undefined ? 'kcal sin datos' : `${kcal(w.calories).toLocaleString('es-AR')} kcal/día`,
    w.sleep === undefined ? 'sin sueño' : `sueño ${hm(w.sleep)}`,
  ].join(' · ');
}

/** "1 a 18 de diciembre", or with both months when they differ. */
function span(first: number, last: number): string {
  const a = new Date(first);
  const b = new Date(last);
  const month = (d: Date) => d.toLocaleDateString('es-AR', { month: 'long' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} de ${month(b)}` : `${a.getDate()} de ${month(a)} a ${b.getDate()} de ${month(b)}`;
}
/** The last day of a span that ends at a midnight. */
const lastDay = (to: number) => to - 1;

interface Column {
  key: number;
  value?: number;
  /** Where a range starts (SpO2): the column goes from here to `value`. */
  low?: number;
  /** Below the column: the day of the month, or the week's Monday. */
  below: string;
  /** For the screen reader, with its article: "el lunes 28", "la semana del 21/12". */
  spoken: string;
  /** In progress: lighter. */
  light: boolean;
  /** Not there yet: empty, not grey. */
  future: boolean;
}

/**
 * One column per day or week, oldest first: one without a value is grey (no data, never 0). Columns with `low` are
 * ranges, on a scale from the lowest to the highest of them with a point of room, as the SpO2 chart in Hoy.
 */
function ByDay({ columns, unit, name, format, color }: { columns: Column[]; unit: 'día' | 'semana'; name: string; format: (n: number) => string; color: string }) {
  const { colors } = useTheme();
  const measured = columns.filter((c) => c.value !== undefined);
  const highest = Math.max(1, ...measured.map((c) => c.value!));
  const top = measured.find((c) => c.value === highest);
  const past = columns.filter((c) => !c.future).length;
  const ranged = measured.some((c) => c.low !== undefined);
  const lowest = ranged ? Math.min(...measured.map((c) => c.low!)) : 0;
  const floor = ranged ? lowest - 1 : 0;
  const ceiling = ranged ? highest + 1 : highest;
  const y = (v: number) => ((v - floor) / (ceiling - floor)) * CHART_HEIGHT;
  const summary = !top ? 'sin datos' : ranged ? `de ${format(lowest)} a ${format(highest)}` : `máximo ${format(highest)} ${top.spoken}`;
  return (
    <Card>
      <View accessible accessibilityLabel={`Gráfico de ${name} por ${unit}: ${summary}, ${measured.length} de ${past} ${unit}s con datos`}>
        <View style={styles.chartRow}>
          <View style={styles.scale}>
            <Label size="note" muted>
              {format(highest)}
            </Label>
            <Label size="note" muted>
              {ranged ? format(lowest) : 0}
            </Label>
          </View>
          <View style={[styles.chart, { height: CHART_HEIGHT }]}>
            {columns.map((c) => (
              <View key={c.key} style={[styles.column, c.value === undefined && !c.future && { backgroundColor: colors.missing }]}>
                {c.value !== undefined && (
                  <View
                    style={[
                      styles.columnBar,
                      {
                        bottom: y(c.low ?? floor),
                        height: c.low === undefined ? y(c.value) : Math.max(3, y(c.value) - y(c.low)),
                        backgroundColor: color,
                        opacity: c.light ? 0.45 : 1,
                      },
                    ]}
                  />
                )}
              </View>
            ))}
          </View>
        </View>
        <View style={styles.chartRow}>
          <View style={styles.spacer} />
          <View style={styles.dates}>
            {columns.map((c) => (
              <Label key={c.key} size="note" muted style={styles.dateLabel}>
                {c.below}
              </Label>
            ))}
          </View>
        </View>
      </View>
    </Card>
  );
}

const STREAKS = [
  { kind: 'exercise', name: 'Ejercicio', value: (d: DayRow) => d.exercise },
  { kind: 'calories', name: 'Calorías', value: (d: DayRow) => (d.calories === undefined ? undefined : d.calories / 1000) },
  { kind: 'steps', name: 'Pasos', value: (d: DayRow) => d.steps },
] as const;

const dayCount = (n: number) => (n === 1 ? '1 día' : `${n} días`);

/** One line per known goal: the current and best streak over every day since the goal is known. */
function Streaks({ all, history, onGoals }: { all: DayRow[]; history: GoalHistory; onGoals: () => void }) {
  const known = STREAKS.filter((s) => history[s.kind]?.length);
  if (!known.length)
    return (
      <Pressable accessibilityRole="button" accessibilityHint="Abre Objetivos" onPress={onGoals}>
        <Card>
          <Label>Cargá tus objetivos ›</Label>
        </Card>
      </Pressable>
    );
  return (
    <Card>
      {known.map((s, i) => {
        const r = goalStreaks(all.map((d) => ({ value: s.value(d), goal: goalAt(history[s.kind]!, d.to), today: d.daysAgo === 0 })));
        return (
          <View
            key={s.kind}
            accessible
            accessibilityLabel={`Racha de ${s.name.toLowerCase()}: ${dayCount(r.current)} seguidos, la mejor ${r.best}`}
            style={[styles.streakHead, i > 0 && styles.streak]}
          >
            <Label style={styles.streakName}>{s.name}</Label>
            <Label style={styles.bold}>{dayCount(r.current)}</Label>
            <Label size="note" muted>
              mejor {r.best}
            </Label>
          </View>
        );
      })}
    </Card>
  );
}

/** `onOpen` shows a day in Hoy, counted back from today; `onWorkouts` opens Ejercicio; `onGoals`, Objetivos. */
export function History({ onOpen, onWorkouts, onGoals }: { onOpen: (daysAgo: number) => void; onWorkouts: () => void; onGoals: () => void }) {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('week');
  /** In Semana, the week shown: 0 is this one, -1 the one before. */
  const [week, setWeek] = useState(0);
  const [rows, setRows] = useState<DayRow[]>();
  const [all, setAll] = useState<DayRow[]>([]);
  const [first, setFirst] = useState<number>();
  const [history, setHistory] = useState<GoalHistory>({});
  const [workouts, setWorkouts] = useState<StoredWorkout[]>([]);
  const [error, setError] = useState<string>();
  const month = period === 'month';

  useEffect(() => {
    setRows(undefined);
    const start = month ? -sinceMonday() - 7 * (MONTH_WEEKS - 1) : -sinceMonday() + 7 * week;
    storedGoalHistory()
      .then((goals) => {
        setHistory(goals);
        const firstGoal = Math.min(...Object.values(goals).flatMap((h) => h.map((g) => g.at)));
        return loadDays(start, month ? 7 * MONTH_WEEKS : 7, Number.isFinite(firstGoal) ? firstGoal : undefined);
      })
      .then(
        (loaded) => {
          setRows(loaded.rows);
          setAll(loaded.all);
          setFirst(loaded.first);
          setWorkouts(loaded.workouts);
        },
        (failure: unknown) => setError(String(failure)),
      );
  }, [month, week]);

  const choose = (next: Period) => {
    setPeriod(next);
    setWeek(0);
  };

  const timed = workouts.filter((w) => w.duration_seconds !== null);
  const trained = timed.reduce((n, w) => n + w.duration_seconds!, 0);
  const workoutsText =
    workouts.length === 0
      ? 'Ninguno en este período'
      : `${workouts.length === 1 ? '1 entrenamiento' : `${workouts.length} entrenamientos`} · ${
          timed.length ? `${Math.round(trained / 60)} min` : 'duración sin datos'
        }${timed.length < workouts.length ? ' (falta la duración de alguno)' : ''}`;

  const weekStart = midnight(-sinceMonday() + 7 * week);
  const header = (
    <>
      <Segmented label="Período" options={PERIODS} value={period} onChange={choose} />
      {!month && (
        <View style={styles.weekHead}>
          <Arrow glyph="‹" label="Semana anterior" disabled={first === undefined || weekStart <= first} onPress={() => setWeek(week - 1)} />
          <Label style={styles.weekTitle}>{week === 0 ? 'Esta semana' : span(weekStart, lastDay(midnight(-sinceMonday() + 7 * week + 7)))}</Label>
          <Arrow glyph="›" label="Semana siguiente" disabled={week === 0} onPress={() => setWeek(week + 1)} />
        </View>
      )}
      {error && <Label color={colors.error}>{error}</Label>}
    </>
  );
  if (!rows) return <Screen title="Historial">{header}</Screen>;

  // The day in progress is left out of the daily averages; last night already ended, so sleep counts it.
  const past = rows.filter((r) => r.daysAgo >= 0);
  const finished = past.filter((r) => r.daysAgo > 0);
  const steps = finished.filter((r) => r.steps !== undefined).map((r) => r.steps!);
  const calories = finished.filter((r) => r.calories !== undefined).map((r) => r.calories!);
  const nights = past.filter((r) => r.sleep !== undefined).map((r) => r.sleep!);

  // Days (or weeks) without anything before the first one with data (before the band, usually) go in one line.
  const weeks = toWeeks(rows);
  const units = month ? weeks : past;
  const empty = (u: DayRow | WeekRow) => ('offset' in u ? !u.days.some(hasData) : !hasData(u));
  const firstWithData = units.findIndex((u) => !empty(u));
  const before = firstWithData === -1 ? units.length : firstWithData;
  const skip = before >= 2 ? before : 0;
  const gapLine = before >= 2 && (before === units.length ? 'Sin datos en este período' : `${span(units[0].from, lastDay(units[before - 1].to))}: sin datos`);

  const dayColumns = (value: (d: DayRow) => number | undefined, light: boolean, low?: (d: DayRow) => number | undefined): Column[] =>
    rows.slice(skip).map((d) => {
      const name = new Date(d.from).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' });
      return {
        key: d.from,
        below: String(new Date(d.from).getDate()),
        spoken: `el ${name}`,
        light: light && d.daysAgo === 0,
        future: d.daysAgo < 0,
        ...(d.daysAgo >= 0 ? { value: value(d), ...(low ? { low: low(d) } : {}) } : {}),
      };
    });
  const weekColumns = (value: (w: WeekRow) => number | undefined, low?: (w: WeekRow) => number | undefined): Column[] =>
    weeks.slice(skip).map((w) => ({
      key: w.from,
      below: w.offset === 0 ? 'Esta' : shortDate(w.from),
      spoken: w.offset === 0 ? 'esta semana' : `la semana del ${shortDate(w.from)}`,
      light: w.offset === 0,
      future: false,
      value: value(w),
      ...(low ? { low: low(w) } : {}),
    }));
  // Over every reading of the period, not a mean of the daily ones.
  const stressAverage = mean(readings(past.map((d) => d.stress)));
  const spo2Average = mean(readings(past.map((d) => d.spo2)));
  const averaged = (value?: number, unit = '') => (value === undefined ? 'sin datos' : `promedio ${value}${unit}`);
  const chart = firstWithData !== -1;

  return (
    <Screen title="Historial">
      {header}
      <SectionHeader title="Rachas" />
      <Streaks all={all} history={history} onGoals={onGoals} />
      <SectionHeader title={`Promedio por día · ${finished.length} ${finished.length === 1 ? 'día terminado' : 'días terminados'}`} />
      <Tiles
        tiles={[
          { label: 'pasos', value: steps.length ? Math.round(average(steps)).toLocaleString('es-AR') : undefined, detail: `${steps.length} de ${finished.length} días` },
          { label: 'calorías', value: calories.length ? `${kcal(average(calories)).toLocaleString('es-AR')} kcal` : undefined, detail: `${calories.length} de ${finished.length} días` },
          { label: 'sueño', value: nights.length ? hm(average(nights)) : undefined, detail: `${nights.length} de ${past.length} noches` },
        ]}
      />
      {chart && (
        <>
          <SectionHeader title={month ? 'Pasos por día, promedio por semana' : 'Pasos por día'} />
          <ByDay
            columns={month ? weekColumns((w) => w.steps && Math.round(w.steps)) : dayColumns((d) => d.steps, true)}
            unit={month ? 'semana' : 'día'}
            name="pasos"
            format={(n) => n.toLocaleString('es-AR')}
            color={colors.steps}
          />
          <SectionHeader title={month ? 'Sueño por noche, promedio por semana' : 'Sueño por noche'} />
          <ByDay
            columns={month ? weekColumns((w) => w.sleep) : dayColumns((d) => d.sleep, false)}
            unit={month ? 'semana' : 'día'}
            name="sueño"
            format={hm}
            color={colors.sleep}
          />
          <SectionHeader title={`${month ? 'Estrés por semana' : 'Estrés por día'} · ${averaged(stressAverage)}`} />
          <ByDay
            columns={month ? weekColumns((w) => mean(w.stress)) : dayColumns((d) => mean(d.stress), true)}
            unit={month ? 'semana' : 'día'}
            name="estrés"
            format={String}
            color={colors.sleep}
          />
          <SectionHeader title={`${month ? 'SpO2 por semana' : 'SpO2 por día'}, mínima y máxima · ${averaged(spo2Average, ' %')}`} />
          <ByDay
            columns={month ? weekColumns((w) => w.spo2?.max, (w) => w.spo2?.min) : dayColumns((d) => d.spo2?.max, true, (d) => d.spo2?.min)}
            unit={month ? 'semana' : 'día'}
            name="SpO2"
            format={(n) => `${n} %`}
            color={colors.heart}
          />
        </>
      )}
      <SectionHeader title={month ? 'Semanas' : 'Días'} />
      <Card>
        {month
          ? weeks
              .slice(skip)
              .reverse()
              .map((w) => (
                <LinkRow
                  key={w.from}
                  title={w.offset === 0 ? 'Esta semana, en curso' : span(w.from, lastDay(w.to))}
                  detail={weekValues(w)}
                  onPress={() => {
                    setPeriod('week');
                    setWeek(w.offset);
                  }}
                />
              ))
          : past
              .slice(skip)
              .reverse()
              .map((r) => <LinkRow key={r.from} title={dayTitle(r)} detail={dayValues(r)} onPress={() => onOpen(r.daysAgo)} />)}
        {gapLine && (
          <Label size="note" muted style={styles.gap}>
            {gapLine}
          </Label>
        )}
      </Card>
      <SectionHeader title="Entrenamientos" />
      <Card>
        <LinkRow title="Ver en Ejercicio" detail={workoutsText} onPress={onWorkouts} />
      </Card>
      <Label size="note" muted>
        Actualizado a las {time(Date.now())}. Un día se cuenta en la zona del teléfono; el sueño, en el día en que terminó. Las semanas van de lunes a domingo.
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { paddingVertical: 12 },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekTitle: { flex: 1, textAlign: 'center' },
  streak: { marginTop: 12 },
  streakHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  streakName: { flex: 1 },
  bold: { fontWeight: '700' },
  chartRow: { flexDirection: 'row', gap: 8 },
  scale: { width: 52, height: CHART_HEIGHT, justifyContent: 'space-between' },
  spacer: { width: 52 },
  chart: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  column: { flex: 1, marginHorizontal: 1, borderRadius: 3, justifyContent: 'flex-end' },
  columnBar: { position: 'absolute', left: 0, right: 0, borderRadius: 3 },
  dates: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  dateLabel: { flex: 1, textAlign: 'center' },
});
