// Ejercicio: the band's workouts, minutes per week since the first one (at most 12 weeks), the chosen week Monday to
// Sunday with a bar per day, and its workouts below, or one day's (openspec/changes/workout-tab, workout-list-compact,
// workout-zones-weeks, workouts-week-view). From this phone's database; what the band did not send says so, never 0.

import {
  edwardsTrimp,
  intensityMinutes,
  loadTrend,
  TREND_WEEKS,
  maxHeartRate,
  MODERATE_PERCENT,
  VIGOROUS_PERCENT,
  WHO_WEEKLY_MODERATE,
  type IntensityMinutes,
  type MinuteHeartRate,
  minuteHeartRate,
  observedMaxHeartRate,
  ZONE_FLOORS,
  zoneMinutes,
  zoneOf,
  type MaxHeartRate,
  type ZoneMinutes,
} from '@fit-tracker/algorithms';
import { workoutDistance, workoutDuration, workoutName } from '@fit-tracker/contracts';
import { compareWorkout, readHeartRate, readWorkoutMinutes, readWorkouts, workoutDays, type WorkoutComparison, type HeartRateSpan, type WorkoutDay, type StoredWorkout } from '@fit-tracker/storage';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';

import { Arrow } from './DayPicker';
import { time } from './DayScreen';
import { openLocalDatabase } from './localDatabase';
import { DAY_KINDS, storedDevice } from './syncDay';
import { useTheme } from './theme';
import { Card, Disclosure, Label, Screen } from './ui';
import { BIRTH_YEAR_KEY, readSetting } from './weather';

const WEEKS = 12;
const MINUTE = 60_000;
const BAR_HEIGHT = 120;
const WEEK_HEIGHT = 80;
const DAY_HEIGHT = 64;
const NO_DATA = 'Sin datos';

interface Loaded {
  /** The last 12 weeks, Monday to Sunday, the current one last. */
  weeks: WorkoutDay[];
  /** Every day of those weeks, in order (7 per week). */
  days: WorkoutDay[];
  /** Index of today in `days`. */
  today: number;
  deviceId: string;
  /** Undefined without a birth year on the phone: no zones then, never invented ones. */
  max?: MaxHeartRate;
  /** The heart rate of each minute inside any stored workout. */
  minutes: MinuteHeartRate[];
  /** Every stored workout, to compare each with the earlier ones of its type. */
  all: StoredWorkout[];
}

async function load(): Promise<Loaded> {
  const { database, source } = DAY_KINDS.band;
  const db = await openLocalDatabase(database);
  const deviceId = (await storedDevice(db))?.id ?? '';
  const now = new Date();
  // Local midnights: the day of the month may run below 1, Date rolls it back.
  const monday = now.getDate() - ((now.getDay() + 6) % 7);
  const at = (day: number) => new Date(now.getFullYear(), now.getMonth(), day).getTime();
  const firstDay = monday - 7 * (WEEKS - 1);
  const weekStarts = Array.from({ length: WEEKS }, (_, i) => at(firstDay + 7 * i));
  const dayStarts = Array.from({ length: WEEKS * 7 }, (_, i) => at(firstDay + i));
  // All of them: the weeks only keep their own, the comparisons need the whole history.
  const workouts = await readWorkouts(db, deviceId, source, 0, Date.now() + 1);
  const birthYear = await readSetting<number | null>(BIRTH_YEAR_KEY);
  const minutes = await readWorkoutMinutes(db, deviceId, source);
  return {
    weeks: workoutDays(workouts, weekStarts),
    days: workoutDays(workouts, dayStarts),
    today: (WEEKS - 1) * 7 + ((now.getDay() + 6) % 7),
    deviceId,
    minutes,
    all: workouts,
    ...(birthYear ? { max: maxHeartRate(now.getFullYear() - birthYear, observedMaxHeartRate(minutes)) } : {}),
  };
}

/** The heart rate of each minute of one workout, read when it is first opened, not when the tab opens. */
async function loadHeart(deviceId: string, w: StoredWorkout): Promise<HeartRateSpan[]> {
  const { database, source } = DAY_KINDS.band;
  return readHeartRate(await openLocalDatabase(database), deviceId, source, w.start_at, w.end_at, MINUTE);
}

const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;
const dayName = (at: number, weekday: 'long' | 'short') => new Date(at).toLocaleDateString('es-AR', { weekday, day: 'numeric' });
const capitalized = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const shortDate = (at: number) => new Date(at).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' });
/** Whole minutes of a workout: the last one usually starts a few seconds before the end and has no reading. */
const wholeMinutes = (w: StoredWorkout) => Math.max(1, Math.floor((w.end_at - w.start_at) / MINUTE));
/** The minutes with a reading inside a workout's whole minutes. */
const minutesOf = (w: StoredWorkout, minutes: readonly MinuteHeartRate[]) =>
  minutes.filter((m) => m.start >= w.start_at && m.start < w.start_at + wholeMinutes(w) * MINUTE);
/** Intensity minutes of a week's workouts. */
const weekIntensity = (week: WorkoutDay, minutes: readonly MinuteHeartRate[], max: number) =>
  intensityMinutes(week.workouts.flatMap((w) => minutesOf(w, minutes)), max);

/** Monday 00:00 of `weeks` weeks before (negative) or after the week starting at `from`. */
const weekFrom = (from: number, weeks: number) => {
  const d = new Date(from);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * weeks).getTime();
};
/** Edwards' load of the workouts that started in [from, to), and whether some minute had no reading. */
const loadOf = (data: Loaded, max: number, from: number, to: number) => {
  let load = 0;
  let incomplete = false;
  for (const w of data.all.filter((x) => x.start_at >= from && x.start_at < to)) {
    const zones = zoneMinutes(minutesOf(w, data.minutes), max, wholeMinutes(w));
    load += edwardsTrimp(zones);
    incomplete ||= zones.missing > 0;
  }
  return { load, incomplete };
};

/** Without the type's name: ~110 names, each with its own gender. */
const comparisonText = (c: WorkoutComparison) => {
  if (c.kind === 'first') return 'Primer entrenamiento de este tipo';
  if (c.kind === 'longest') return `El más largo de este tipo hasta ahora (${c.total} en total)`;
  const diff = Math.round(Math.abs(c.seconds) / 60);
  const of = `tu promedio de este tipo (${c.previous === 1 ? '1 anterior' : `${c.previous} anteriores`})`;
  return diff === 0 ? `Igual a ${of}` : `${diff} min ${c.seconds > 0 ? 'más' : 'menos'} que ${of}`;
};

/** "semana del 22/12 al 28/12". */
const weekName = (from: number) => `semana del ${shortDate(from)} al ${shortDate(from + 6 * 86_400_000 + 3_600_000)}`;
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
  /** Index in `loaded.weeks`. */
  const [week, setWeek] = useState(WEEKS - 1);
  /** Index in `loaded.days` when the list shows one day; the whole week otherwise. */
  const [chosenDay, setChosenDay] = useState<number>();
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string>();

  /** A list with a single workout starts with it open; any other starts closed. */
  const show = (workouts: StoredWorkout[]) => setOpen(new Set(workouts.length === 1 ? [workouts[0].start_at] : []));
  const chooseWeek = (data: Loaded, i: number) => {
    setWeek(i);
    setChosenDay(undefined);
    show(data.weeks[i].workouts);
  };
  /** Tapping the chosen day again goes back to the whole week. */
  const chooseDay = (data: Loaded, i: number) => {
    const again = i === chosenDay;
    setChosenDay(again ? undefined : i);
    show(again ? data.weeks[week].workouts : data.days[i].workouts);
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
        show(data.weeks[WEEKS - 1].workouts);
      },
      (failure: unknown) => setError(String(failure)),
    );
  }, []);

  if (!loaded)
    return (
      <Screen title="Ejercicio">
        {error && <Label color={colors.error}>{error}</Label>}
      </Screen>
    );

  // The weeks chart starts at the first week with a workout: the empty ones before say nothing.
  const firstWeek = Math.max(0, loaded.weeks.findIndex((w) => w.workouts.length > 0));
  const shownWeeks = loaded.weeks.slice(loaded.weeks.some((w) => w.workouts.length) ? firstWeek : WEEKS - 1);
  const highest = Math.max(1, ...shownWeeks.map((w) => w.seconds ?? 0));
  const weekDays = loaded.days.slice(week * 7, week * 7 + 7);
  const busiest = Math.max(1, ...weekDays.map((d) => d.seconds ?? 0));
  const listed = chosenDay === undefined ? loaded.weeks[week] : loaded.days[chosenDay];
  const thisWeek = week === WEEKS - 1;
  return (
    <Screen title="Ejercicio">
      {error && <Label color={colors.error}>{error}</Label>}
      {shownWeeks.length > 1 && (
        <Card>
          <View style={styles.row}>
            <Label size="note" muted>
              Minutos por semana
            </Label>
            <Label size="note" muted>
              máx. {minutes(highest)}
            </Label>
          </View>
          <View style={styles.weeks}>
            {shownWeeks.map((w, j) => {
              const i = firstWeek + j;
              const on = i === week;
              return (
                <Pressable
                  key={w.from}
                  style={[styles.track, { height: WEEK_HEIGHT }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${weekName(w.from)}: ${daySummary(w)}`}
                  onPress={() => chooseWeek(loaded, i)}
                >
                  {w.seconds !== undefined && (
                    <View style={[styles.bar, { height: Math.max(3, (w.seconds / highest) * WEEK_HEIGHT), backgroundColor: colors.steps }]} />
                  )}
                  <View style={[styles.mark, { backgroundColor: on ? colors.text : 'transparent' }]} />
                </Pressable>
              );
            })}
          </View>
          <View style={styles.row}>
            <Label size="note" muted>
              {shortDate(shownWeeks[0].from)}
            </Label>
            <Label size="note" muted>
              esta semana
            </Label>
          </View>
        </Card>
      )}
      <View style={styles.weekHead}>
        <Arrow glyph="‹" label="Semana anterior" disabled={week <= firstWeek} onPress={() => chooseWeek(loaded, week - 1)} />
        <Label style={styles.weekTitle}>{thisWeek ? 'Esta semana' : weekName(loaded.weeks[week].from)}</Label>
        <Arrow glyph="›" label="Semana siguiente" disabled={thisWeek} onPress={() => chooseWeek(loaded, week + 1)} />
      </View>
      <Card>
        <Label>
          {daySummary(loaded.weeks[week])}
          {loaded.weeks[week].workouts.length ? ` · ${kcalSummary(loaded.weeks[week])}` : ''}
        </Label>
        <View style={styles.days}>
          {weekDays.map((d, i) => {
            const index = week * 7 + i;
            const on = index === chosenDay;
            const future = index > loaded.today;
            return (
              <Pressable
                key={d.from}
                style={styles.day}
                disabled={future}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: future }}
                accessibilityLabel={`${dayName(d.from, 'long')}: ${future ? 'todavía no pasó' : daySummary(d)}`}
                accessibilityHint={on ? 'Vuelve a toda la semana' : 'Muestra solo este día'}
                onPress={() => chooseDay(loaded, index)}
              >
                <View style={[styles.dayTrack, { height: DAY_HEIGHT }]}>
                  {d.seconds !== undefined && (
                    <View style={[styles.bar, { height: Math.max(3, (d.seconds / busiest) * DAY_HEIGHT), backgroundColor: colors.steps, opacity: on || chosenDay === undefined ? 1 : 0.45 }]} />
                  )}
                </View>
                <Label size="note" color={on ? colors.text : colors.text2} style={on && styles.chosen}>
                  {dayName(d.from, 'short')}
                </Label>
              </Pressable>
            );
          })}
        </View>
        {loaded.max && loaded.weeks[week].workouts.length > 0 && (
          <Intensity
            minutes={weekIntensity(loaded.weeks[week], loaded.minutes, loaded.max.bpm)}
            measured={loaded.weeks[week].workouts.reduce((n, w) => n + minutesOf(w, loaded.minutes).length, 0)}
            max={loaded.max.bpm}
          >
            <WeekLoad data={loaded} max={loaded.max.bpm} from={loaded.weeks[week].from} />
          </Intensity>
        )}
      </Card>
      <View style={styles.row}>
        <Label size="title">{chosenDay === undefined ? 'Entrenamientos' : capitalized(dayName(listed.from, 'long'))}</Label>
        {chosenDay !== undefined && (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => chooseDay(loaded, chosenDay)}>
            <Label color={colors.action}>Toda la semana</Label>
          </Pressable>
        )}
      </View>
      {listed.workouts.length === 0 ? (
        <Label muted>{chosenDay === undefined ? 'No hay entrenamientos esta semana.' : 'No hay entrenamientos este día.'}</Label>
      ) : (
        <Label size="note" muted>
          {typeSummary(listed)}
        </Label>
      )}
      {listed.workouts.map((w) => (
        <WorkoutRow
          key={w.start_at}
          workout={w}
          deviceId={loaded.deviceId}
          max={loaded.max}
          comparison={compareWorkout(w, loaded.all)}
          open={open.has(w.start_at)}
          onToggle={() => toggle(w.start_at)}
          withDay={chosenDay === undefined}
        />
      ))}
      <Label size="note" muted>
        Lo que informa la pulsera. Un entrenamiento cuenta en el día en que empezó, en la zona del teléfono.
      </Label>
    </Screen>
  );
}

/** One line per workout; tapping it opens the band's values and the heart rate of each minute. */
function WorkoutRow({
  workout: w,
  deviceId,
  max,
  comparison,
  open,
  onToggle,
  withDay,
}: {
  workout: StoredWorkout;
  deviceId: string;
  max?: MaxHeartRate;
  comparison?: WorkoutComparison;
  open: boolean;
  onToggle: () => void;
  /** In a week's list, the line starts with the day. */
  withDay: boolean;
}) {
  const { colors } = useTheme();
  const name = workoutName(w.activity_code ?? undefined);
  const line = `${withDay ? `${dayName(w.start_at, 'short')} · ` : ''}${time(w.start_at)} · ${w.duration_seconds === null ? 'duración sin datos' : minutes(w.duration_seconds)} · ${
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
      {open && comparison && <Label size="note">{comparisonText(comparison)}</Label>}
      {open && <WorkoutDetail workout={w} deviceId={deviceId} max={max} color={colors.error} />}
    </Card>
  );
}

function WorkoutDetail({ workout: w, deviceId, max, color }: { workout: StoredWorkout; deviceId: string; max?: MaxHeartRate; color: string }) {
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
      {heart && <HeartLine workout={w} heart={heart} max={max} />}
    </>
  );
}

const GRID = 10;
const LEFT = 32;
/** Zones 1 to 5 as a sequential ramp of the heart colour: ordered, and the zone bar also says them in numbers. */
const ZONE_OPACITY = [0.45, 0.6, 0.75, 0.88, 1] as const;

/**
 * The heart rate of each minute of the workout as a line, from the band's per-minute records, each stretch in the
 * colour of its zone when there is a maximum. A minute without it breaks the line, never 0 and never bridged.
 * Grid lines every 10 bpm. Labelled apart from the workout's own min–max, which comes from another record.
 */
function HeartLine({ workout, heart, max }: { workout: StoredWorkout; heart: HeartRateSpan[]; max?: MaxHeartRate }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  if (heart.length === 0)
    return (
      <Label size="note" muted>
        FC por minuto: {NO_DATA}
      </Label>
    );
  // Only whole minutes: the last one usually starts a few seconds before the end and has no reading.
  const count = Math.max(1, Math.floor((workout.end_at - workout.start_at) / MINUTE));
  const byMinute = new Map(heart.map((s) => [Math.round((s.start - workout.start_at) / MINUTE), s]));
  const shown = [...byMinute].filter(([i]) => i < count).map(([, s]) => s);
  if (shown.length === 0)
    return (
      <Label size="note" muted>
        FC por minuto: {NO_DATA}
      </Label>
    );
  const low = Math.min(...shown.map((s) => s.min));
  const high = Math.max(...shown.map((s) => s.max));
  const bottom = Math.floor(low / GRID) * GRID;
  const top = Math.max(bottom + GRID, Math.ceil(high / GRID) * GRID);
  const grid = Array.from({ length: (top - bottom) / GRID + 1 }, (_, i) => bottom + i * GRID);
  const plot = width - LEFT;
  const x = (i: number) => LEFT + (count === 1 ? plot / 2 : (i / (count - 1)) * plot);
  const y = (bpm: number) => 6 + (1 - (bpm - bottom) / (top - bottom)) * (BAR_HEIGHT - 12);
  /** The colour of a minute: its zone's shade of the heart colour, grey below zone 1, plain heart colour without zones. */
  const paint = (s: HeartRateSpan) => {
    const zone = max ? zoneOf(minuteHeartRate(s), max.bpm) : 5;
    return zone === 0 ? { color: colors.text2, opacity: 1 } : { color: colors.heart, opacity: ZONE_OPACITY[zone - 1] };
  };
  const zones = max && zoneMinutes(shown, max.bpm, count);
  return (
    <>
      <Label size="note" muted>
        FC por minuto
      </Label>
      <View
        accessible
        accessibilityLabel={`FC por minuto durante el entrenamiento: de ${low} a ${high} lpm, ${shown.length} de ${count} minutos con datos`}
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
            {Array.from({ length: count }, (_, i) => {
              const s = byMinute.get(i);
              if (!s) return null;
              const before = byMinute.get(i - 1);
              const after = byMinute.get(i + 1);
              // A minute alone between gaps is a dot; otherwise a stretch from the minute before, in this minute's zone.
              if (!before && !(after && i + 1 < count))
                return <Circle key={i} cx={x(i)} cy={y(minuteHeartRate(s))} r={3} fill={paint(s).color} fillOpacity={paint(s).opacity} />;
              return (
                <G key={i}>
                  {before && (
                    <Line
                      x1={x(i - 1)}
                      y1={y(minuteHeartRate(before))}
                      x2={x(i)}
                      y2={y(minuteHeartRate(s))}
                      stroke={paint(s).color}
                      strokeOpacity={paint(s).opacity}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                    />
                  )}
                  {/* A minute with more than one reading also shows its range. */}
                  {s.min !== s.max && <Line x1={x(i)} x2={x(i)} y1={y(s.min)} y2={y(s.max)} stroke={colors.heart} strokeWidth={1.5} />}
                </G>
              );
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
      {zones && max ? (
        <Zones zones={zones} max={max} />
      ) : (
        <Label size="note" muted>
          Para ver las zonas de FC, abrí Yo → Perfil con conexión y cargá tu año de nacimiento.
        </Label>
      )}
    </>
  );
}

/**
 * A week's intensity minutes with the WHO reference as a fact, not a goal; the week's load (`children`) below; how both
 * are counted, with the thresholds in bpm, folded away.
 */
function Intensity({ minutes: m, measured, max, children }: { minutes: IntensityMinutes; measured: number; max: number; children: ReactNode }) {
  const bpm = (percent: number) => Math.ceil((max * percent) / 100);
  return (
    <>
      <Label>Minutos de intensidad: {m.equivalent}</Label>
      <Label size="note" muted>
        {m.equivalent === 0 &&
          (measured ? `Ningún minuto llegó a ${bpm(MODERATE_PERCENT)} lpm, donde empieza la intensidad moderada. ` : 'Los entrenamientos no tienen FC. ')}
        La OMS sugiere {WHO_WEEKLY_MODERATE} por semana.
      </Label>
      {children}
      <Disclosure title="¿Cómo se calcula?">
        <Label size="note" muted>
          Intensidad: {m.moderate} min moderados (desde {bpm(MODERATE_PERCENT)} lpm) más el doble de {m.vigorous} vigorosos (desde{' '}
          {bpm(VIGOROUS_PERCENT)} lpm). Solo cuenta minutos dentro de entrenamientos. La referencia de la OMS es {WHO_WEEKLY_MODERATE} moderados o{' '}
          {WHO_WEEKLY_MODERATE / 2} vigorosos por semana.
        </Label>
        <Label size="note" muted>
          Carga: cada minuto suma el número de su zona de FC (zona 1 suma 1, zona 5 suma 5); debajo de la zona 1 no suma. Es el TRIMP de
          Edwards.
        </Label>
      </Disclosure>
    </>
  );
}

const TREND_TEXT = { lower: 'más baja que lo habitual', similar: 'parecida a lo habitual', higher: 'más alta que lo habitual' } as const;

/** The week's Edwards load and, with 4 weeks of history before, how it compares with their mean. Descriptive only. */
function WeekLoad({ data, max, from }: { data: Loaded; max: number; from: number }) {
  const week = loadOf(data, max, from, weekFrom(from, 1));
  const previous = Array.from({ length: TREND_WEEKS }, (_, i) => loadOf(data, max, weekFrom(from, i - TREND_WEEKS), weekFrom(from, i - TREND_WEEKS + 1)).load);
  // History is enough when the first stored workout falls in the 4th week before or earlier.
  const first = data.all[0]?.start_at ?? from;
  const enough = first < weekFrom(from, 1 - TREND_WEEKS);
  const trend = enough ? loadTrend(week.load, previous) : undefined;
  const day = new Date(first);
  const firstMonday = new Date(day.getFullYear(), day.getMonth(), day.getDate() - ((day.getDay() + 6) % 7)).getTime();
  const since = shortDate(weekFrom(firstMonday, TREND_WEEKS));
  return (
    <>
      <Label>
        Carga de la semana: {week.load}
        {trend ? `, ${TREND_TEXT[trend.trend]}` : ''}
      </Label>
      <Label size="note" muted>
        {week.load === 0 && !week.incomplete ? `Ningún minuto llegó a la zona 1 (${Math.round((max * ZONE_FLOORS[0]) / 10)} lpm). ` : ''}
        {week.incomplete ? 'Incompleta: algún minuto no tiene FC. ' : ''}
        {trend
          ? `Promedio de tus 4 semanas anteriores: ${Math.round(trend.usual)}.`
          : enough
            ? 'Tus 4 semanas anteriores no tienen carga para comparar.'
            : `Se va a poder comparar con tus 4 semanas anteriores desde la semana del ${since}.`}
      </Label>
    </>
  );
}

/** Minutes in each zone, in numbers and as a stacked bar, with the maximum they come from. */
function Zones({ zones, max }: { zones: ZoneMinutes; max: MaxHeartRate }) {
  const { colors } = useTheme();
  const total = zones.zones.reduce((a, b) => a + b, 0) + zones.below;
  const bpm = (tenths: number) => Math.round((max.bpm * tenths) / 10);
  const source =
    max.source === 'estimated'
      ? 'estimada por edad'
      : `observada el ${new Date(max.at ?? 0).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })}`;
  const rows: [string, number, number][] = [
    ...zones.zones.map((n, i): [string, number, number] => [
      `Zona ${i + 1}: ${bpm(ZONE_FLOORS[i])}${i < 4 ? `–${bpm(ZONE_FLOORS[i] + 1) - 1}` : ' o más'} lpm`,
      n,
      ZONE_OPACITY[i],
    ]),
    [`Debajo de zona 1 (menos de ${bpm(ZONE_FLOORS[0])} lpm)`, zones.below, 0],
  ];
  const easy = total > 0 && zones.below === total;
  const label = `${rows.map(([name, n]) => `${name}, ${n} min`).join('; ')}${zones.missing ? `; sin dato, ${zones.missing} min` : ''}. FC máxima ${max.bpm} lpm, ${source}.`;
  return (
    <View accessible accessibilityLabel={label} style={{ gap: 4, marginTop: 8 }}>
      <Label size="note" muted>
        Minutos en cada zona de FC
      </Label>
      {easy && <Label size="note">Todo por debajo de la zona 1 (menos de {bpm(ZONE_FLOORS[0])} lpm): esfuerzo suave.</Label>}
      {total > 0 && !easy && (
        <View style={[styles.stack, { backgroundColor: colors.missing }]}>
          {rows.map(([name, n, o]) =>
            n > 0 ? <View key={name} style={{ flex: n, backgroundColor: o ? colors.heart : colors.text2, opacity: o || 1 }} /> : null,
          )}
        </View>
      )}
      {(easy ? [] : rows).map(([name, n, o]) => (
        <View key={name} style={styles.row}>
          <View style={styles.legend}>
            <View style={[styles.swatch, { backgroundColor: o ? colors.heart : colors.text2, opacity: o || 1 }]} />
            <Label size="note" muted>
              {name}
            </Label>
          </View>
          <Label size="note">{n} min</Label>
        </View>
      ))}
      {zones.missing > 0 && (
        <View style={styles.row}>
          <Label size="note" muted>
            Sin dato
          </Label>
          <Label size="note">{zones.missing} min</Label>
        </View>
      )}
      <Label size="note" muted>
        FC máxima {max.bpm} lpm, {source}{max.source === 'estimated' ? ', puede errar unos 10 lpm' : ''}.
      </Label>
    </View>
  );
}

const styles = StyleSheet.create({
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekTitle: { flex: 1, textAlign: 'center' },
  dayTrack: { alignSelf: 'stretch', marginHorizontal: 6, justifyContent: 'flex-end' },
  // Twelve weeks on a ~360dp phone: ~22dp each, the full chart height to tap.
  weeks: { flexDirection: 'row', gap: 3, marginTop: 8 },
  track: { flex: 1, justifyContent: 'flex-end' },
  mark: { height: 3, borderRadius: 2, marginTop: 3 },
  days: { flexDirection: 'row', marginTop: 8 },
  day: { flex: 1, alignItems: 'center', gap: 4, minHeight: 48 },
  stack: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  bar: { borderRadius: 4 },
  chosen: { fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
});
