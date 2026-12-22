// Ejercicio: the band's workouts of the last 7 days, minutes per day on top and the chosen day below
// (openspec/changes/workout-tab). From this phone's database; what the band did not send says so, never 0.

import { workoutDistance, workoutDuration, workoutName } from '@fit-tracker/contracts';
import { readHeartRate, readWorkouts, workoutDays, type HeartRateSpan, type WorkoutDay, type StoredWorkout } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DayChart, time } from './DayScreen';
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
  /** Heart rate of each minute of each workout, by its start. */
  heart: Map<number, HeartRateSpan[]>;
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
  const heart = new Map<number, HeartRateSpan[]>();
  for (const w of workouts) heart.set(w.start_at, await readHeartRate(db, deviceId, source, w.start_at, w.end_at, MINUTE));
  return { days: workoutDays(workouts, starts), heart };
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

export function Workouts() {
  const { colors } = useTheme();
  const [loaded, setLoaded] = useState<Loaded>();
  const [chosen, setChosen] = useState(DAYS - 1);
  const [error, setError] = useState<string>();

  useEffect(() => {
    load().then(setLoaded, (failure: unknown) => setError(String(failure)));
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
                    onPress={() => setChosen(i)}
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
          <Label muted>{daySummary(day)}</Label>
          {day.workouts.length === 0 && <Label muted>No hay entrenamientos este día.</Label>}
          {day.workouts.map((w) => (
            <WorkoutCard key={w.start_at} workout={w} heart={loaded.heart.get(w.start_at) ?? []} />
          ))}
          <Label size="note" muted>
            Lo que informa la pulsera. Un entrenamiento cuenta en el día en que empezó, en la zona del teléfono.
          </Label>
        </>
      )}
    </Screen>
  );
}

function WorkoutCard({ workout: w, heart }: { workout: StoredWorkout; heart: HeartRateSpan[] }) {
  const rows: [string, string][] = [
    ['Duración', w.duration_seconds === null ? NO_DATA : workoutDuration(w.duration_seconds)],
    // Unlike per-minute calories, a workout's already come in kcal.
    ['Calorías', w.calories_raw === null ? NO_DATA : `${w.calories_raw} kcal`],
    ['Pasos', w.steps === null ? NO_DATA : w.steps.toLocaleString('es-AR')],
    ['Distancia', w.distance_raw === null ? NO_DATA : workoutDistance(w.distance_raw)],
    ['FC mínima y máxima', w.min_heart_rate === null || w.max_heart_rate === null ? NO_DATA : `${w.min_heart_rate}–${w.max_heart_rate} lpm`],
  ];
  return (
    <Card>
      <Label size="title">{workoutName(w.activity_code ?? undefined)}</Label>
      <Label muted>
        {time(w.start_at)} a {time(w.end_at)}
      </Label>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Label size="note" muted>
            {label}
          </Label>
          <Label size="note">{value}</Label>
        </View>
      ))}
      <HeartCurve workout={w} heart={heart} />
    </Card>
  );
}

/**
 * The heart rate of each minute of the workout, from the band's per-minute records; a minute without it is grey,
 * never 0. Labelled apart from the workout's own min–max, which comes from another record and may differ.
 */
function HeartCurve({ workout, heart }: { workout: StoredWorkout; heart: HeartRateSpan[] }) {
  const { colors } = useTheme();
  if (heart.length === 0)
    return (
      <Label size="note" muted>
        FC por minuto: {NO_DATA}
      </Label>
    );
  const low = Math.min(...heart.map((s) => s.min));
  const high = Math.max(...heart.map((s) => s.max));
  const bottom = low - 5;
  const range = high + 5 - bottom;
  const y = (value: number) => ((value - bottom) / range) * BAR_HEIGHT;
  const spans = Array.from({ length: Math.max(1, Math.ceil((workout.end_at - workout.start_at) / MINUTE)) }, (_, i) => workout.start_at + i * MINUTE);
  return (
    <>
      <Label size="note" muted>
        FC por minuto
      </Label>
      <DayChart
        label={`FC por minuto durante el entrenamiento: de ${low} a ${high} lpm, ${heart.length} de ${spans.length} minutos con datos`}
        top={String(high)}
        bottom={String(low)}
        hours={[time(workout.start_at), time(workout.end_at)]}
      >
        {spans.map((start) => {
          const span = heart.find((s) => s.start === start);
          return (
            <View key={start} style={[styles.minute, !span && { backgroundColor: colors.missing }]}>
              {span && (
                <View
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: y(span.min),
                    height: Math.max(3, y(span.max) - y(span.min)),
                    borderRadius: 2,
                    backgroundColor: colors.heart,
                  }}
                />
              )}
            </View>
          );
        })}
      </DayChart>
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
  minute: { flex: 1, marginHorizontal: 0.5, borderRadius: 2 },
});
