// Historial: the last week or month of the band, one row per local day, from this phone's database
// (openspec/changes/history-ui-redesign). Missing days stay "sin datos", never 0; averages only count finished days with
// data, so the day in progress does not pull them down.

import { kcal } from '@fit-tracker/contracts';
import { heartRateCoverage, readHours, readWorkouts, type StoredWorkout } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
}

async function loadDays(days: number): Promise<{ rows: DayRow[]; workouts: StoredWorkout[] }> {
  const { database, source } = DAY_KINDS.band;
  const db = await openLocalDatabase(database);
  const deviceId = (await storedDevice(db))?.id ?? '';
  const today = new Date();
  const midnight = (shift: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + shift).getTime();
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
    return {
      from: start,
      daysAgo: days - 1 - i,
      incomplete: heartRateCoverage(inDay, start, Math.min(end, now), now >= end).incomplete,
      ...(steps.length ? { steps: steps.reduce((n, h) => n + (h.steps ?? 0), 0) } : {}),
      ...(calories.length ? { calories: calories.reduce((n, h) => n + h.calories!, 0) } : {}),
      ...(heart.length
        ? { heartMin: Math.min(...heart.map((h) => h.heartRateMin!)), heartMax: Math.max(...heart.map((h) => h.heartRateMax!)) }
        : {}),
      ...(sleep ? { sleep } : {}),
    };
  }).reverse();
  return { rows, workouts };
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

/** One column per day, oldest first; a day without steps is grey (no data, never 0) and today is lighter (in progress). */
function StepsByDay({ days, labelEach }: { days: DayRow[]; labelEach: boolean }) {
  const { colors } = useTheme();
  const measured = days.filter((d) => d.steps !== undefined);
  const highest = Math.max(1, ...measured.map((d) => d.steps!));
  return (
    <Card>
      <View
        accessible
        accessibilityLabel={`Gráfico de pasos por día: hasta ${highest.toLocaleString('es-AR')} en un día, ${measured.length} de ${days.length} días con datos`}
      >
        <View style={styles.chartRow}>
          <View style={styles.scale}>
            <Label size="note" muted>
              {highest.toLocaleString('es-AR')}
            </Label>
            <Label size="note" muted>
              0
            </Label>
          </View>
          <View style={[styles.chart, { height: CHART_HEIGHT }]}>
            {days.map((d) => (
              <View key={d.from} style={[styles.column, d.steps === undefined && { backgroundColor: colors.missing }]}>
                {d.steps !== undefined && (
                  <View
                    style={[
                      styles.columnBar,
                      { height: (d.steps / highest) * CHART_HEIGHT, backgroundColor: colors.steps, opacity: d.daysAgo === 0 ? 0.45 : 1 },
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

/** `onOpen` shows a day in Hoy, counted back from today; `onWorkouts` opens Ejercicio. */
export function History({ onOpen, onWorkouts }: { onOpen: (daysAgo: number) => void; onWorkouts: () => void }) {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('week');
  const [rows, setRows] = useState<DayRow[]>();
  const [workouts, setWorkouts] = useState<StoredWorkout[]>([]);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setRows(undefined);
    loadDays(PERIODS.find((p) => p.value === period)!.days).then(
      (loaded) => {
        setRows(loaded.rows);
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
          <StepsByDay days={chartDays} labelEach={chartDays.length <= 7} />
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
  chartRow: { flexDirection: 'row', gap: 8 },
  scale: { width: 44, height: CHART_HEIGHT, justifyContent: 'space-between' },
  spacer: { width: 44 },
  chart: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  column: { flex: 1, marginHorizontal: 1, borderRadius: 3, justifyContent: 'flex-end' },
  columnBar: { borderRadius: 3 },
  dates: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  dateLabel: { flex: 1, textAlign: 'center' },
});
