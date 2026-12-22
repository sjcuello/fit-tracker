// Historial: the last week or month of the band, one row per local day, from this phone's database.
// Missing days stay "Sin datos", never 0; averages only count days with data.

import { kcal, workoutDistance, workoutDuration, workoutName } from '@fit-tracker/contracts';
import { heartRateCoverage, readHours } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { time } from './DayScreen';
import { openLocalDatabase } from './localDatabase';
import { DAY_KINDS, storedDevice } from './syncDay';
import { useTheme } from './theme';
import { Card, Label, Screen, Segmented } from './ui';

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

/** A workout as the band reported it; NULL = not measured. */
interface WorkoutRow {
  start_at: number;
  end_at: number;
  activity_code: number | null;
  duration_seconds: number | null;
  steps: number | null;
  calories_raw: number | null;
  distance_raw: number | null;
  min_heart_rate: number | null;
  max_heart_rate: number | null;
}

async function loadDays(days: number): Promise<{ rows: DayRow[]; workouts: WorkoutRow[] }> {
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
  const workouts = await db.all<WorkoutRow>(
    `SELECT start_at, end_at, activity_code, duration_seconds, steps, calories_raw, distance_raw, min_heart_rate, max_heart_rate FROM workouts
     WHERE device_id = ? AND source = ? AND start_at >= ? ORDER BY start_at DESC`,
    [deviceId, source, from],
  );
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

function workoutText(w: WorkoutRow): string {
  const day = new Date(w.start_at).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' });
  return [
    `${day}, ${time(w.start_at)} a ${time(w.end_at)}`,
    workoutName(w.activity_code ?? undefined),
    w.duration_seconds === null ? 'duración sin dato' : workoutDuration(w.duration_seconds),
    // Unlike per-minute calories, a workout's already come in kcal.
    w.calories_raw === null ? 'calorías sin dato' : `${w.calories_raw} kcal`,
    w.steps === null ? 'pasos sin dato' : `${w.steps.toLocaleString('es-AR')} pasos`,
    w.distance_raw === null ? 'distancia sin dato' : workoutDistance(w.distance_raw),
    w.min_heart_rate === null || w.max_heart_rate === null ? 'FC sin dato' : `FC ${w.min_heart_rate}–${w.max_heart_rate} lpm`,
  ].join(' · ');
}

const hm = (ms: number) => `${Math.floor(ms / 3_600_000)} h ${String(Math.round((ms % 3_600_000) / 60_000)).padStart(2, '0')}`;

/** `onOpen` shows a day in Hoy, counted back from today. */
export function History({ onOpen }: { onOpen: (daysAgo: number) => void }) {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('week');
  const [rows, setRows] = useState<DayRow[]>();
  const [workouts, setWorkouts] = useState<WorkoutRow[]>([]);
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

  const measured = rows?.filter((r) => r.steps !== undefined) ?? [];
  const total = measured.reduce((n, r) => n + r.steps!, 0);
  const slept = rows?.filter((r) => r.sleep !== undefined) ?? [];
  const burned = rows?.filter((r) => r.calories !== undefined) ?? [];
  const highest = Math.max(1, ...measured.map((r) => r.steps!));
  return (
    <Screen title="Historial">
      <Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />
      {error && <Label color={colors.error}>{error}</Label>}
      {rows && (
        <>
          <View style={styles.row}>
            <Card style={styles.half}>
              <Label size="note" muted>
                Pasos por día con datos
              </Label>
              <Label size="title">{measured.length ? Math.round(total / measured.length).toLocaleString('es-AR') : 'Sin datos'}</Label>
              <Label size="note" muted>
                {measured.length} de {rows.length} días
              </Label>
            </Card>
            <Card style={styles.half}>
              <Label size="note" muted>
                Calorías por día con datos
              </Label>
              <Label size="title">{burned.length ? `${kcal(burned.reduce((n, r) => n + r.calories!, 0) / burned.length).toLocaleString('es-AR')} kcal` : 'Sin datos'}</Label>
              <Label size="note" muted>
                {burned.length} de {rows.length} días
              </Label>
            </Card>
          </View>
          <View style={styles.row}>
            <Card style={styles.half}>
              <Label size="note" muted>
                Sueño promedio
              </Label>
              <Label size="title">{slept.length ? hm(slept.reduce((n, r) => n + r.sleep!, 0) / slept.length) : 'Sin datos'}</Label>
              <Label size="note" muted>
                {slept.length} de {rows.length} noches
              </Label>
            </Card>
          </View>
          <Card>
            {rows.map((r) => (
              <Pressable
                key={r.from}
                style={styles.day}
                accessibilityRole="button"
                accessibilityHint="Abre el día en Hoy"
                onPress={() => onOpen(r.daysAgo)}
                accessibilityLabel={`${new Date(r.from).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' })}: ${
                  r.steps === undefined ? 'pasos sin datos' : `${r.steps} pasos`
                }${r.calories === undefined ? '' : `, ${kcal(r.calories)} kilocalorías`}${r.heartMin ? `, FC ${r.heartMin} a ${r.heartMax}${r.incomplete ? ', incompleto' : ''}` : ''}${r.sleep ? `, sueño ${hm(r.sleep)}` : ''}`}
              >
                <Label size="note" muted style={styles.date}>
                  {new Date(r.from).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' })}
                </Label>
                <View style={[styles.track, r.steps === undefined && { backgroundColor: colors.missing }]}>
                  {r.steps !== undefined && <View style={[styles.bar, { backgroundColor: colors.steps, width: `${(r.steps / highest) * 100}%` }]} />}
                </View>
                <Label size="note" style={styles.value}>
                  {r.steps === undefined ? '—' : r.steps.toLocaleString('es-AR')}
                </Label>
                <Label size="note" style={[styles.value, styles.kcal]}>
                  {r.calories === undefined ? '—' : kcal(r.calories)}
                </Label>
                <Label size="note" style={[styles.value, styles.heart]}>
                  {r.heartMin === undefined ? '—' : `${r.incomplete ? '!' : ''}${r.heartMin}–${r.heartMax}`}
                </Label>
                <Label size="note" style={styles.value}>
                  {r.sleep ? hm(r.sleep) : '—'}
                </Label>
              </Pressable>
            ))}
            <Label size="note" muted>
              Columnas: día, pasos, kcal, FC mínima–máxima en lpm y sueño. Gris: sin datos, no cero. !: día incompleto, con FC en menos de 12 de sus 24 horas. Tocá un día para verlo.
            </Label>
          </Card>
          <Card>
            <Label size="note" muted>
              Entrenamientos
            </Label>
            {workouts.length === 0 && <Label muted>No hay entrenamientos en este período.</Label>}
            {workouts.map((w) => (
              <Label key={w.start_at}>{workoutText(w)}</Label>
            ))}
            <Label size="note" muted>
              Lo que informa la pulsera.
            </Label>
          </Card>
          <Label size="note" muted>
            Actualizado a las {time(Date.now())}. Un día se cuenta en la zona del teléfono; el sueño, en el día en que terminó.
          </Label>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  // Sized for a ~360dp-wide phone: date, bar, steps, kcal, heart rate and sleep in one row.
  day: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30 },
  date: { width: 52 },
  track: { flex: 1, height: 14, borderRadius: 4, justifyContent: 'center' },
  bar: { height: 14, borderRadius: 4 },
  value: { width: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
  kcal: { width: 32 },
  heart: { width: 62 },
});
