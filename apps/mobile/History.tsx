// Historial: the last week or month of the band, one row per local day, from this phone's database
// (openspec/changes/history-ui-redesign). Missing days stay "sin datos", never 0; averages only count finished days with
// data, so the day in progress does not pull them down.

import { goalAt, goalStreaks, type GoalDay } from '@fit-tracker/algorithms';
import { kcal } from '@fit-tracker/contracts';
import { heartRateCoverage, readHours, readWorkouts, type StoredWorkout } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { storedGoalHistory, type GoalHistory } from './band';
import { time } from './DayScreen';
import { openLocalDatabase } from './localDatabase';
import { DAY_KINDS, storedDevice } from './syncDay';
import { useTheme } from './theme';
import { Card, Label, LinkRow, Screen, SectionHeader, Segmented, Tiles } from './ui';

const PERIODS = [
  { value: 'week', label: 'Semana', days: 7 },
  { value: 'month', label: 'Mes', days: 30 },
] as const;
type Period = (typeof PERIODS)[number]['value'];

interface DayRow {
  from: number;
  to: number;
  /** Counted back from today, as Hoy takes it. */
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
}

const DAY = 86_400_000;

/**
 * The period's days, newest first, and every day since the first known goal (oldest first) for the streaks, which count
 * the whole of it.
 */
async function loadDays(period: number, firstGoal: number | undefined): Promise<{ rows: DayRow[]; all: DayRow[]; workouts: StoredWorkout[] }> {
  const { database, source } = DAY_KINDS.band;
  const db = await openLocalDatabase(database);
  const deviceId = (await storedDevice(db))?.id ?? '';
  const today = new Date();
  const midnight = (shift: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + shift).getTime();
  // ponytail: a year of hours at most; read by month if streaks ever go further back.
  const days = Math.min(366, Math.max(period, firstGoal === undefined ? 0 : Math.ceil((midnight(1) - firstGoal) / DAY)));
  const from = midnight(1 - days);
  const now = Date.now();
  const hours = await readHours(db, deviceId, source, from, now);
  const nights = await db.all<{ start_at: number; end_at: number }>(
    'SELECT start_at, end_at FROM sleep_sessions WHERE device_id = ? AND end_at >= ?',
    [deviceId, from],
  );
  const workouts = await readWorkouts(db, deviceId, source, from, now + 1);
  const rows = Array.from({ length: days }, (_, i) => {
    const start = midnight(1 - days + i);
    const end = midnight(2 - days + i);
    const inDay = hours.filter((h) => h.start >= start && h.start < end);
    const steps = inDay.filter((h) => h.stepMinutes > 0);
    const heart = inDay.filter((h) => h.heartRateMinutes > 0);
    const calories = inDay.filter((h) => h.calories !== undefined);
    const sleep = Math.max(0, ...nights.filter((n) => n.end_at >= start && n.end_at < end).map((n) => n.end_at - n.start_at));
    const trained = workouts.filter((w) => w.start_at >= start && w.start_at < end);
    const exercise =
      trained.some((w) => w.duration_seconds === null) || (!trained.length && !inDay.length)
        ? undefined
        : Math.round(trained.reduce((n, w) => n + w.duration_seconds!, 0) / 60);
    return {
      from: start,
      to: end,
      daysAgo: days - 1 - i,
      incomplete: heartRateCoverage(inDay, start, Math.min(end, now), now >= end).incomplete,
      ...(steps.length ? { steps: steps.reduce((n, h) => n + (h.steps ?? 0), 0) } : {}),
      ...(calories.length ? { calories: calories.reduce((n, h) => n + h.calories!, 0) } : {}),
      ...(heart.length
        ? { heartMin: Math.min(...heart.map((h) => h.heartRateMin!)), heartMax: Math.max(...heart.map((h) => h.heartRateMax!)) }
        : {}),
      ...(sleep ? { sleep } : {}),
      ...(exercise === undefined ? {} : { exercise }),
    };
  });
  const periodFrom = midnight(1 - period);
  return { rows: rows.slice(-period).reverse(), all: rows, workouts: workouts.filter((w) => w.start_at >= periodFrom) };
}

const hm = (ms: number) => `${Math.floor(ms / 3_600_000)} h ${String(Math.round((ms % 3_600_000) / 60_000)).padStart(2, '0')}`;
const CHART_HEIGHT = 100;

const hasData = (r: DayRow) => r.steps !== undefined || r.calories !== undefined || r.heartMin !== undefined || r.sleep !== undefined;
const average = (values: number[]) => values.reduce((n, v) => n + v, 0) / values.length;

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

/** "1 a 18 de diciembre", or with both months when they differ. */
function span(first: number, last: number): string {
  const a = new Date(first);
  const b = new Date(last);
  const month = (d: Date) => d.toLocaleDateString('es-AR', { month: 'long' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} de ${month(b)}` : `${a.getDate()} de ${month(a)} a ${b.getDate()} de ${month(b)}`;
}

/**
 * One column per day, oldest first, of `value`: a day without it is grey (no data, never 0). With `inProgress`, today is
 * lighter, since it has not ended.
 */
function ByDay({
  days,
  labelEach,
  name,
  value,
  format,
  color,
  inProgress,
}: {
  days: DayRow[];
  labelEach: boolean;
  name: string;
  value: (d: DayRow) => number | undefined;
  format: (n: number) => string;
  color: string;
  inProgress?: boolean;
}) {
  const { colors } = useTheme();
  const measured = days.filter((d) => value(d) !== undefined);
  const highest = Math.max(1, ...measured.map((d) => value(d)!));
  const top = measured.find((d) => value(d) === highest);
  const topName = top && new Date(top.from).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' });
  return (
    <Card>
      <View
        accessible
        accessibilityLabel={`Gráfico de ${name} por día: ${top ? `máximo ${format(highest)} el ${topName}` : 'sin datos'}, ${measured.length} de ${days.length} días con datos`}
      >
        <View style={styles.chartRow}>
          <View style={styles.scale}>
            <Label size="note" muted>
              {format(highest)}
            </Label>
            <Label size="note" muted>
              0
            </Label>
          </View>
          <View style={[styles.chart, { height: CHART_HEIGHT }]}>
            {days.map((d) => {
              const v = value(d);
              return (
                <View key={d.from} style={[styles.column, v === undefined && { backgroundColor: colors.missing }]}>
                  {v !== undefined && (
                    <View
                      style={[
                        styles.columnBar,
                        { height: (v / highest) * CHART_HEIGHT, backgroundColor: color, opacity: inProgress && d.daysAgo === 0 ? 0.45 : 1 },
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>
        </View>
        <View style={styles.chartRow}>
          <View style={styles.spacer} />
          <View style={styles.dates}>
            {labelEach ? (
              days.map((d) => (
                <Label key={d.from} size="note" muted style={styles.dateLabel}>
                  {new Date(d.from).getDate()}
                </Label>
              ))
            ) : (
              <>
                <Label size="note" muted>
                  {new Date(days[0].from).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
                </Label>
                <Label size="note" muted>
                  Hoy
                </Label>
              </>
            )}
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

/**
 * One line per known goal: the current and best streak over every day since the goal is known, and a dot per day of the
 * period (met, missed, no data in grey, today in progress lighter as in the steps chart, empty before the goal was known).
 */
function Streaks({ all, period, history, onGoals }: { all: DayRow[]; period: number; history: GoalHistory; onGoals: () => void }) {
  const { colors } = useTheme();
  const known = STREAKS.filter((s) => history[s.kind]?.length);
  if (!known.length)
    return (
      <Pressable accessibilityRole="button" accessibilityHint="Abre Objetivos" onPress={onGoals}>
        <Card>
          <Label>Cargá tus objetivos ›</Label>
        </Card>
      </Pressable>
    );
  const size = period <= 7 ? 12 : 8;
  const dot = (d: GoalDay): object => {
    if (d === 'met') return { backgroundColor: colors.steps };
    if (d === 'missed') return { borderWidth: 1.5, borderColor: colors.steps };
    if (d === 'absent') return { backgroundColor: colors.missing };
    if (d === 'pending') return { backgroundColor: colors.steps, opacity: 0.45 };
    return {};
  };
  return (
    <Card>
      {known.map((s, i) => {
        const r = goalStreaks(all.map((d) => ({ value: s.value(d), goal: goalAt(history[s.kind]!, d.to), today: d.daysAgo === 0 })));
        const shown = r.days.slice(-period);
        const count = (d: GoalDay) => shown.filter((x) => x === d).length;
        const spoken = `Racha de ${s.name.toLowerCase()}: ${dayCount(r.current)} seguidos, la mejor ${r.best}. En ${
          period <= 7 ? 'la semana' : 'el mes'
        }: ${count('met')} cumplidos, ${count('missed')} sin cumplir, ${count('absent')} sin datos${count('pending') ? ', hoy en curso' : ''}`;
        return (
          <View key={s.kind} accessible accessibilityLabel={spoken} style={i > 0 && styles.streak}>
            <View style={styles.streakHead}>
              <Label style={styles.streakName}>{s.name}</Label>
              <Label style={styles.bold}>{dayCount(r.current)}</Label>
              <Label size="note" muted>
                mejor {r.best}
              </Label>
            </View>
            <View style={styles.dots}>
              {shown.map((d, j) => (
                <View key={j} style={[{ width: size, height: size, borderRadius: size / 2 }, dot(d)]} />
              ))}
            </View>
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
  const [rows, setRows] = useState<DayRow[]>();
  const [all, setAll] = useState<DayRow[]>([]);
  const [history, setHistory] = useState<GoalHistory>({});
  const [workouts, setWorkouts] = useState<StoredWorkout[]>([]);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setRows(undefined);
    storedGoalHistory()
      .then((goals) => {
        setHistory(goals);
        const firstGoal = Math.min(...Object.values(goals).flatMap((h) => h.map((g) => g.at)));
        return loadDays(PERIODS.find((p) => p.value === period)!.days, Number.isFinite(firstGoal) ? firstGoal : undefined);
      })
      .then(
        (loaded) => {
          setRows(loaded.rows);
          setAll(loaded.all);
          setWorkouts(loaded.workouts);
        },
        (failure: unknown) => setError(String(failure)),
      );
  }, [period]);

  const timed = workouts.filter((w) => w.duration_seconds !== null);
  const trained = timed.reduce((n, w) => n + w.duration_seconds!, 0);
  const workoutsText =
    workouts.length === 0
      ? 'Ninguno en este período'
      : `${workouts.length === 1 ? '1 entrenamiento' : `${workouts.length} entrenamientos`} · ${
          timed.length ? `${Math.round(trained / 60)} min` : 'duración sin datos'
        }${timed.length < workouts.length ? ' (falta la duración de alguno)' : ''}`;

  if (!rows)
    return (
      <Screen title="Historial">
        <Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />
        {error && <Label color={colors.error}>{error}</Label>}
      </Screen>
    );

  // The day in progress is listed but left out of the daily averages; last night already ended, so sleep counts it.
  const finished = rows.filter((r) => r.daysAgo > 0);
  const steps = finished.filter((r) => r.steps !== undefined).map((r) => r.steps!);
  const calories = finished.filter((r) => r.calories !== undefined).map((r) => r.calories!);
  const nights = rows.filter((r) => r.sleep !== undefined).map((r) => r.sleep!);
  const oldestFirst = [...rows].reverse();
  // Days without anything before the first one with data (before the band, usually) go in one line.
  const firstWithData = oldestFirst.findIndex(hasData);
  const before = firstWithData === -1 ? oldestFirst.length : firstWithData;
  const listed = oldestFirst.slice(before >= 2 ? before : 0).reverse();
  const chartDays = oldestFirst.slice(before >= 2 && before < oldestFirst.length ? before : 0);

  return (
    <Screen title="Historial">
      <Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />
      {error && <Label color={colors.error}>{error}</Label>}
      <SectionHeader title="Rachas" />
      <Streaks all={all} period={rows.length} history={history} onGoals={onGoals} />
      <SectionHeader title={`Promedio por día · ${finished.length} días terminados`} />
      <Tiles
        tiles={[
          { label: 'pasos', value: steps.length ? Math.round(average(steps)).toLocaleString('es-AR') : undefined, detail: `${steps.length} de ${finished.length} días` },
          { label: 'calorías', value: calories.length ? `${kcal(average(calories)).toLocaleString('es-AR')} kcal` : undefined, detail: `${calories.length} de ${finished.length} días` },
          { label: 'sueño', value: nights.length ? hm(average(nights)) : undefined, detail: `${nights.length} de ${rows.length} noches` },
        ]}
      />
      {chartDays.length > 0 && firstWithData !== -1 && (
        <>
          <SectionHeader title="Pasos por día" />
          <ByDay
            days={chartDays}
            labelEach={chartDays.length <= 7}
            name="pasos"
            value={(d) => d.steps}
            format={(n) => n.toLocaleString('es-AR')}
            color={colors.steps}
            inProgress
          />
          <SectionHeader title="Sueño por noche" />
          <ByDay days={chartDays} labelEach={chartDays.length <= 7} name="sueño" value={(d) => d.sleep} format={hm} color={colors.sleep} />
        </>
      )}
      <SectionHeader title="Días" />
      <Card>
        {listed.map((r) => (
          <LinkRow key={r.from} title={dayTitle(r)} detail={dayValues(r)} onPress={() => onOpen(r.daysAgo)} />
        ))}
        {before >= 2 && (
          <Label size="note" muted style={styles.gap}>
            {before === oldestFirst.length ? 'Sin datos en este período' : `${span(oldestFirst[0].from, oldestFirst[before - 1].from)}: sin datos`}
          </Label>
        )}
      </Card>
      <SectionHeader title="Entrenamientos" />
      <Card>
        <LinkRow title="Ver en Ejercicio" detail={workoutsText} onPress={onWorkouts} />
      </Card>
      <Label size="note" muted>
        Actualizado a las {time(Date.now())}. Un día se cuenta en la zona del teléfono; el sueño, en el día en que terminó.
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { paddingVertical: 12 },
  streak: { marginTop: 12 },
  streakHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  streakName: { flex: 1 },
  bold: { fontWeight: '700' },
  dots: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, minHeight: 12 },
  chartRow: { flexDirection: 'row', gap: 8 },
  scale: { width: 52, height: CHART_HEIGHT, justifyContent: 'space-between' },
  spacer: { width: 52 },
  chart: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  column: { flex: 1, marginHorizontal: 1, borderRadius: 3, justifyContent: 'flex-end' },
  columnBar: { borderRadius: 3 },
  dates: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  dateLabel: { flex: 1, textAlign: 'center' },
});
