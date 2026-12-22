// Ejercicio: the band's workouts of the last 7 days, minutes per day on top and the chosen day below
// (openspec/changes/workout-tab, workout-list-compact). From this phone's database; what the band did not send says so, never 0.

import { workoutDistance, workoutDuration, workoutName } from '@fit-tracker/contracts';
import { readHeartRate, readWorkouts, workoutDays, type HeartRateSpan, type WorkoutDay, type StoredWorkout } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { time } from './DayScreen';
import { openLocalDatabase } from './localDatabase';
import { DAY_KINDS, storedDevice } from './syncDay';
import { useTheme } from './theme';
import { Card, Label, Screen } from './ui';

const DAYS = 7;
const MINUTE = 60_000;
const BAR_HEIGHT = 120;
const NO_DATA = 'Sin datos';

interface Loaded {
  days: WorkoutDay[];
  deviceId: string;
}

async function load(): Promise<Loaded> {
  const { database, source } = DAY_KINDS.band;
  const db = await openLocalDatabase(database);
  const deviceId = (await storedDevice(db))?.id ?? '';
  const today = new Date();
  const starts = Array.from({ length: DAYS }, (_, i) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - (DAYS - 1 - i)).getTime(),
  );
  const workouts = await readWorkouts(db, deviceId, source, starts[0], Date.now() + 1);
  return { days: workoutDays(workouts, starts), deviceId };
}

/** The heart rate of each minute of one workout, read when it is first opened, not when the tab opens. */
async function loadHeart(deviceId: string, w: StoredWorkout): Promise<HeartRateSpan[]> {
  const { database, source } = DAY_KINDS.band;
  return readHeartRate(await openLocalDatabase(database), deviceId, source, w.start_at, w.end_at, MINUTE);
}

const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;
const dayName = (at: number, weekday: 'long' | 'short') => new Date(at).toLocaleDateString('es-AR', { weekday, day: 'numeric' });
/** "32 min, 2 entrenamientos" or "sin entrenamientos": a day without workouts has no minutes, not 0. */
const daySummary = (day: WorkoutDay) =>
  day.workouts.length === 0
    ? 'sin entrenamientos'
    : `${day.seconds === undefined ? 'duración sin datos' : minutes(day.seconds)}${day.incomplete ? ' (falta la duración de alguno)' : ''}, ${
        day.workouts.length === 1 ? '1 entrenamiento' : `${day.workouts.length} entrenamientos`
      }`;
const kcalSummary = (day: WorkoutDay) =>
  `${day.calories === undefined ? 'kcal sin datos' : `${day.calories} kcal`}${day.caloriesIncomplete && day.calories !== undefined ? ' (falta la de alguno)' : ''}`;
/** "3 × Caminata al aire libre · 1 × Levantamiento de pesas", in the order each type first appears. */
const typeSummary = (day: WorkoutDay) => {
  const counts = new Map<string, number>();
  for (const w of day.workouts) {
    const name = workoutName(w.activity_code ?? undefined);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, n]) => `${n} × ${name}`).join(' · ');
};

export function Workouts() {
  const { colors } = useTheme();
  const [loaded, setLoaded] = useState<Loaded>();
  const [chosen, setChosen] = useState(DAYS - 1);
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string>();

  /** Choosing a day closes every workout, except a day's only one, which starts open. */
  const choose = (days: WorkoutDay[], i: number) => {
    setChosen(i);
    setOpen(new Set(days[i].workouts.length === 1 ? [days[i].workouts[0].start_at] : []));
  };
  const toggle = (start: number) =>
    setOpen((was) => {
      const now = new Set(was);
      if (!now.delete(start)) now.add(start);
      return now;
    });

  useEffect(() => {
    load().then(
      (data) => {
        setLoaded(data);
        choose(data.days, DAYS - 1);
      },
      (failure: unknown) => setError(String(failure)),
    );
  }, []);

  const day = loaded?.days[chosen];
  const highest = Math.max(1, ...(loaded?.days.map((d) => d.seconds ?? 0) ?? []));
  return (
    <Screen title="Entrenamientos">
      {error && <Label color={colors.error}>{error}</Label>}
      {loaded && day && (
        <>
          <Card>
            <Label size="note" muted>
              Minutos de entrenamiento por día
            </Label>
            <View style={styles.week}>
              {loaded.days.map((d, i) => {
                const on = i === chosen;
                return (
                  <Pressable
                    key={d.from}
                    style={styles.column}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${dayName(d.from, 'long')}: ${daySummary(d)}`}
                    onPress={() => choose(loaded.days, i)}
                  >
                    <Label size="note" muted>
                      {d.seconds === undefined ? '' : `${d.incomplete ? '!' : ''}${Math.round(d.seconds / 60)}`}
                    </Label>
                    <View style={[styles.track, { height: BAR_HEIGHT }]}>
                      {d.seconds !== undefined && (
                        <View
                          style={[
                            styles.bar,
                            { height: Math.max(3, (d.seconds / highest) * BAR_HEIGHT), backgroundColor: on ? colors.action : colors.text2 },
                          ]}
                        />
                      )}
                    </View>
                    <Label size="note" color={on ? colors.text : colors.text2} style={on && styles.chosen}>
                      {dayName(d.from, 'short')}
                    </Label>
                  </Pressable>
                );
              })}
            </View>
            <Label size="note" muted>
              Tocá un día para ver sus entrenamientos. Un día sin barra no tiene entrenamientos. !: a algún entrenamiento le falta la duración.
            </Label>
          </Card>
          <Label size="title">{dayName(day.from, 'long')}</Label>
          {day.workouts.length === 0 ? (
            <Label muted>No hay entrenamientos este día.</Label>
          ) : (
            <>
              <Label muted>
                {daySummary(day)} · {kcalSummary(day)}
              </Label>
              <Label size="note" muted>
                {typeSummary(day)}
              </Label>
            </>
          )}
          {day.workouts.map((w) => (
            <WorkoutRow key={w.start_at} workout={w} deviceId={loaded.deviceId} open={open.has(w.start_at)} onToggle={() => toggle(w.start_at)} />
          ))}
          <Label size="note" muted>
            Lo que informa la pulsera. Un entrenamiento cuenta en el día en que empezó, en la zona del teléfono.
          </Label>
        </>
      )}
    </Screen>
  );
}

/** One line per workout; tapping it opens the band's values and the heart rate of each minute. */
function WorkoutRow({ workout: w, deviceId, open, onToggle }: { workout: StoredWorkout; deviceId: string; open: boolean; onToggle: () => void }) {
  const { colors } = useTheme();
  const name = workoutName(w.activity_code ?? undefined);
  const line = `${time(w.start_at)} · ${w.duration_seconds === null ? 'duración sin datos' : minutes(w.duration_seconds)} · ${
    w.calories_raw === null ? 'kcal sin datos' : `${w.calories_raw} kcal`
  }`;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${name}, ${line}`}
        onPress={onToggle}
        style={styles.head}
      >
        <View style={{ flex: 1 }}>
          <Label>{name}</Label>
          <Label size="note" muted>
            {line}
          </Label>
        </View>
        <Label muted>{open ? '▲' : '▼'}</Label>
      </Pressable>
      {open && <WorkoutDetail workout={w} deviceId={deviceId} color={colors.error} />}
    </Card>
  );
}

function WorkoutDetail({ workout: w, deviceId, color }: { workout: StoredWorkout; deviceId: string; color: string }) {
  const [heart, setHeart] = useState<HeartRateSpan[]>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    loadHeart(deviceId, w).then(setHeart, (failure: unknown) => setError(String(failure)));
  }, [deviceId, w]);
  const rows: [string, string][] = [
    ['Horario', `${time(w.start_at)} a ${time(w.end_at)}`],
    ['Duración', w.duration_seconds === null ? NO_DATA : workoutDuration(w.duration_seconds)],
    // Unlike per-minute calories, a workout's already come in kcal.
    ['Calorías', w.calories_raw === null ? NO_DATA : `${w.calories_raw} kcal`],
    ['Pasos', w.steps === null ? NO_DATA : w.steps.toLocaleString('es-AR')],
    ['Distancia', w.distance_raw === null ? NO_DATA : workoutDistance(w.distance_raw)],
    ['FC mínima y máxima', w.min_heart_rate === null || w.max_heart_rate === null ? NO_DATA : `${w.min_heart_rate}–${w.max_heart_rate} lpm`],
  ];
  return (
    <>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Label size="note" muted>
            {label}
          </Label>
          <Label size="note">{value}</Label>
        </View>
      ))}
      {error && <Label color={color}>{error}</Label>}
      {!error && !heart && (
        <Label size="note" muted>
          Cargando FC por minuto…
        </Label>
      )}
      {heart && <HeartLine workout={w} heart={heart} />}
    </>
  );
}

const GRID = 10;
const LEFT = 32;

/**
 * The heart rate of each minute of the workout as a line, from the band's per-minute records. A minute without it
 * breaks the line, never 0 and never bridged. Grid lines every 10 bpm. Labelled apart from the workout's own
 * min–max, which comes from another record and may differ.
 */
function HeartLine({ workout, heart }: { workout: StoredWorkout; heart: HeartRateSpan[] }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  if (heart.length === 0)
    return (
      <Label size="note" muted>
        FC por minuto: {NO_DATA}
      </Label>
    );
  const low = Math.min(...heart.map((s) => s.min));
  const high = Math.max(...heart.map((s) => s.max));
  const bottom = Math.floor(low / GRID) * GRID;
  const top = Math.max(bottom + GRID, Math.ceil(high / GRID) * GRID);
  const grid = Array.from({ length: (top - bottom) / GRID + 1 }, (_, i) => bottom + i * GRID);
  // Only whole minutes: the last one usually starts a few seconds before the end and has no reading.
  const count = Math.max(1, Math.floor((workout.end_at - workout.start_at) / MINUTE));
  const plot = width - LEFT;
  const x = (i: number) => LEFT + (count === 1 ? plot / 2 : (i / (count - 1)) * plot);
  const y = (bpm: number) => 6 + (1 - (bpm - bottom) / (top - bottom)) * (BAR_HEIGHT - 12);
  // Runs of consecutive minutes with a reading; a gap starts a new run.
  const runs: { i: number; s: HeartRateSpan }[][] = [];
  for (let i = 0; i < count; i++) {
    const s = heart.find((h) => h.start === workout.start_at + i * MINUTE);
    if (!s) runs.push([]);
    else (runs.at(-1) ?? runs[runs.push([]) - 1]).push({ i, s });
  }
  const mid = (s: HeartRateSpan) => (s.min + s.max) / 2;
  return (
    <>
      <Label size="note" muted>
        FC por minuto (de los minutos guardados; puede no llegar a la mínima y máxima de arriba)
      </Label>
      <View
        accessible
        accessibilityLabel={`FC por minuto durante el entrenamiento: de ${low} a ${high} lpm, ${heart.length} de ${count} minutos con datos`}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: BAR_HEIGHT, marginTop: 8 }}
      >
        {width > LEFT && (
          <Svg width={width} height={BAR_HEIGHT}>
            {grid.map((bpm) => (
              <G key={bpm}>
                <Line x1={LEFT} x2={width} y1={y(bpm)} y2={y(bpm)} stroke={colors.missing} strokeWidth={1} />
                <SvgText x={0} y={y(bpm) + 4} fontSize={11} fill={colors.text2}>
                  {bpm}
                </SvgText>
              </G>
            ))}
            {runs
              .filter((run) => run.length > 0)
              .map((run) =>
                run.length === 1 ? (
                  <Circle key={run[0].i} cx={x(run[0].i)} cy={y(mid(run[0].s))} r={3} fill={colors.heart} />
                ) : (
                  <Polyline
                    key={run[0].i}
                    points={run.map(({ i, s }) => `${x(i)},${y(mid(s))}`).join(' ')}
                    fill="none"
                    stroke={colors.heart}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                  />
                ),
              )}
            {/* A minute with more than one reading also shows its range. */}
            {heart
              .filter((s) => s.min !== s.max)
              .map((s) => {
                const i = (s.start - workout.start_at) / MINUTE;
                return i < count ? <Line key={s.start} x1={x(i)} x2={x(i)} y1={y(s.min)} y2={y(s.max)} stroke={colors.heart} strokeWidth={1.5} /> : null;
              })}
          </Svg>
        )}
      </View>
      <View style={[styles.row, { marginLeft: LEFT }]}>
        <Label size="note" muted>
          {time(workout.start_at)}
        </Label>
        <Label size="note" muted>
          {time(workout.end_at)}
        </Label>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 4, marginTop: 8 },
  // Seven columns on a ~360dp phone: each ~45dp wide, tall enough to tap.
  column: { flex: 1, alignItems: 'center', gap: 4, minHeight: 48 },
  track: { alignSelf: 'stretch', justifyContent: 'flex-end' },
  bar: { borderRadius: 4 },
  chosen: { fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
});
