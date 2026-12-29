// One day as it is stored on this phone: the readings of the band, or the ones the simulator invents. Each kind has its
// own database. Laid out as openspec/changes/today-ui-redesign: a compact header, six tiles with the day's numbers, the
// detail in groups (activity, sleep, heart and stress) and the hourly table folded.

import { kcal, workoutDuration, workoutName } from '@fit-tracker/contracts';
import { saveSimulation, simulate } from '@fit-tracker/simulator';
import {
  errorText,
  getCursor,
  heartRateCoverage,
  pendingSync,
  noDataYet,
  readableError,
  readHours,
  readHeartRate,
  readingDue,
  readWorkouts,
  sleepStages,
  syncOwner,
  upsertDevice,
  type HourSummary,
  type HeartRateSpan,
  type PendingSync,
  type StageShare,
  type StoredSegment,
  type StoredWorkout,
} from '@fit-tracker/storage';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, RefreshControl, StyleSheet, Text, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';

import { storedSession, type Session } from './api';
import { isHolding, isLinked, readPairedBand, storedBattery, type BatteryReading } from './band';
import { LINKED, useLinkText } from './BandCard';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { log } from './log';
import { batched, DAY_KINDS, describeSync, nextUpload, plural, storedDevice, syncDay, time, type DayKind } from './syncDay';
import { useTheme } from './theme';
import { Action, Card, Disclosure, Label, LinkRow, Pill, Screen, SectionHeader, type } from './ui';

/** One value when both ends are equal. */
const range = (low: number, high: number) => (low === high ? String(low) : `${low}–${high}`);

const SEED = 1;
/** Simulated days. Yesterday too: the night that ends today starts there. */
const DAYS = 2;
const HOUR = 3_600_000;
/** One column of the heart rate chart. */
const HEART_SPAN = 15 * 60_000;
const CHART_HEIGHT = 120;
const HOURS = ['00', '06', '12', '18', '24'];
/** Below this, the band should be charged soon. */
const LOW_BATTERY = 20;

/** "Pulsera: 68 % · a las 15:09", with the date when it was read another day. */
function describeBattery({ percent, at }: BatteryReading): string {
  const read = new Date(at);
  const when = read.toDateString() === new Date().toDateString() ? `a las ${time(at)}` : `el ${read.toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' })} a las ${time(at)}`;
  return percent < LOW_BATTERY ? `Pulsera: ${percent} %, cargala pronto · ${when}` : `Pulsera: ${percent} % · ${when}`;
}
const ADDRESS = 'simulator';
const NO_DATA = 'Sin datos';
const TEXTS = {
  band: {
    title: 'Hoy',
    notice: '',
    empty: 'Todavía no hay lecturas de la pulsera en este teléfono.',
    emptyDay: undefined,
  },
  simulated: {
    title: 'Datos simulados',
    notice: '⚠ Son inventados, no son mediciones de nadie. Se envían solo si lo pedís, y solo a la API de tu Mac.',
    empty: 'Todavía no hay datos simulados en este teléfono.',
    // One line instead of six "Sin datos" cards and an empty hourly table (settings-ui-redesign).
    emptyDay: 'No hay datos simulados para este día: «Generar hasta ahora» los crea.',
  },
};

interface Day {
  from: number;
  /** End of the day, or now: later hours have not happened, they are not missing. */
  until: number;
  hours: HourSummary[];
  stored: { minutes: number; first: number | null; last: number | null; interrupted: number };
  pending: PendingSync;
  night?: {
    id: string;
    start_at: number;
    end_at: number;
    sleep_score: number | null;
    avg_heart_rate: number | null;
    avg_hrv: number | null;
    avg_spo2: number | null;
    avg_breath_rate: number | null;
  };
  /** Undefined when the night has no stages. */
  stages?: StageShare[];
  /** Heart rate per span of `HEART_SPAN`, only the spans with a measurement. */
  heartRate: HeartRateSpan[];
  /** Last battery level read from the band; only for the band. */
  battery?: BatteryReading;
  /** The workouts that started this day. */
  workouts: StoredWorkout[];
}

async function load(kind: DayKind, daysAgo: number): Promise<Day> {
  const { database, source } = DAY_KINDS[kind];
  const db = await openLocalDatabase(database);
  const deviceId = (await storedDevice(db))?.id ?? '';
  const now = new Date();
  const midnight = (shift: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo + shift).getTime();
  const from = midnight(0);
  const until = Math.min(midnight(1), now.getTime());
  const [stored] = await db.all<Day['stored']>(
    `SELECT count(*) AS minutes, min(bucket_start) AS first, max(bucket_start) AS last,
       (SELECT count(*) FROM outbox_batches WHERE status = 'in_flight') AS interrupted
     FROM minute_metrics WHERE device_id = ?`,
    [deviceId],
  );
  const [night] = await db.all<NonNullable<Day['night']>>(
    'SELECT id, start_at, end_at, sleep_score, avg_heart_rate, avg_hrv, avg_spo2, avg_breath_rate FROM sleep_sessions WHERE device_id = ? AND end_at >= ? AND end_at < ? ORDER BY end_at DESC LIMIT 1',
    [deviceId, from, until],
  );
  const segments = night
    ? await db.all<StoredSegment>('SELECT start_at, end_at, stage FROM sleep_segments WHERE session_id = ? ORDER BY seq', [night.id])
    : [];
  const hours = await readHours(db, deviceId, source, from, until);
  return { from, until, hours, stored, night, stages: sleepStages(segments), heartRate: await readHeartRate(db, deviceId, source, from, until, HEART_SPAN), battery: kind === 'band' ? await storedBattery() : undefined, pending: await pendingSync(db, deviceId), workouts: await readWorkouts(db, deviceId, source, from, until) };
}

async function generate(): Promise<void> {
  const db = await openLocalDatabase('simulator.db');
  const deviceId = await localDeviceId(db, ADDRESS);
  await upsertDevice(db, { id: deviceId, address: ADDRESS, model: `Simulator ${SEED}` });
  const until = Math.floor(Date.now() / 1000);
  await saveSimulation(db, deviceId, simulate({ seed: SEED, until, days: DAYS }), until);
}

export { time };
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Only before the first time: from then on this phone sends them to that account alone. */
const confirmOwner = (name: string) =>
  new Promise<boolean>((resolve) => {
    Alert.alert(
      'Enviar tus datos',
      `Tus mediciones se guardan en la Mac, en la cuenta «${name}». Quedan ligadas a ella: este teléfono no las va a enviar a otra.`,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Enviar', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });

const duration = (ms: number, short = false) => {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
  return short ? hours : `${hours} min`;
};

/**
 * One day of this phone: Hoy for the band, or the simulated data. The session comes from above; a session the API
 * refuses while sending is forgotten there, so the new one goes back up with onSession.
 */
export function DayScreen({
  kind,
  session,
  onSession,
  onLogin,
  onBack,
  onWorkouts,
  daysAgo: shownFirst = 0,
}: {
  kind: DayKind;
  /** The day shown first, counted back from today. */
  daysAgo?: number;
  session?: Session;
  onSession: (session?: Session) => void;
  onLogin: () => void;
  /** Shows "‹ Ajustes" above the title. */
  onBack?: () => void;
  /** Opens Ejercicio from a workout of the day. */
  onWorkouts?: () => void;
}) {
  const { colors } = useTheme();
  const link = useLinkText();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const texts = TEXTS[kind];
  const [daysAgo, setDaysAgo] = useState(shownFirst);
  const [day, setDay] = useState<Day>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<string>();
  const [autoError, setAutoError] = useState<string>();
  const [pulled, setPulled] = useState(false);

  const show = async (shown: number, before?: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      await before?.();
      setDay(await load(kind, shown));
      setDaysAgo(shown);
    } catch (failure) {
      log(`Error: ${errorText(failure)}`);
      setError(readableError(failure));
      // What was saved before the failure is still worth showing.
      await load(kind, shown).then(setDay, () => undefined);
    }
    try {
      // An expired session is forgotten while sending.
      onSession(await storedSession());
    } catch {
      onSession(undefined);
      setError('No se pudo leer la sesión guardada. Volvé a entrar.');
    } finally {
      setBusy(false);
    }
  };

  /** `ask` false never shows a dialog: the first send waits for «Actualizar». `batch` waits for the next upload. */
  const send = async (session: Session, ask = true, batch = false): Promise<string> => {
    const next = batch ? await nextUpload(kind) : undefined;
    if (next) {
      log(batched(next));
      return batched(next);
    }
    if (kind === 'band' && !session.synthetic) {
      const db = await openLocalDatabase(DAY_KINDS.band.database);
      if (!(await syncOwner(db))) {
        if (!ask) return 'Envío: el primer envío se confirma tocando «Actualizar»';
        if (!(await confirmOwner(session.name))) return 'Envío: cancelado, no se envió nada';
      }
    }
    const sent = describeSync(await syncDay(kind, session));
    log(sent);
    return sent;
  };

  /** `ask` false is the automatic reading: no permission dialog, no confirmation. `batch` groups the send. */
  const update = async (ask = true, batch = !ask) => {
    setAutoError(undefined);
    log(ask ? 'Actualizar: leyendo la pulsera…' : 'Lectura automática: leyendo la pulsera…');
    const reading = await readPairedBand(ask);
    const read =
      `Lectura: ${plural(reading.saved, 'minuto nuevo o corregido', 'minutos nuevos o corregidos')} desde el ` +
      `${new Date(reading.from * 1000).toLocaleDateString('es-AR')} ${time(reading.from * 1000)}` +
      (reading.malformed ? `, ${plural(reading.malformed, 'ilegible', 'ilegibles')}` : '') +
      (reading.sleepError
        ? noDataYet(reading.sleepError)
          ? '. Todavía no hay sueño registrado en la pulsera'
          : `. Sueño sin leer (${readableError(reading.sleepError)})`
        : `. Noches: ${reading.nights.length}`);
    log(reading.sleepError ? `${read} [${reading.sleepError}]` : read);
    // Shown before sending: without a connection the reading is safe in the phone anyway.
    setResult(read);
    if (session) setResult(`${read}\n${await send(session, ask, batch)}`);
  };

  /**
   * On open and on return: reads like «Actualizar» when the last finished reading (the steps cursor) is old, only with
   * a real account and a paired band. Never alerts: a failure goes to the pill and the live log.
   */
  const autoUpdate = async () => {
    try {
      const current = await storedSession();
      if (kind !== 'band' || !current || current.synthetic) return;
      const db = await openLocalDatabase(DAY_KINDS.band.database);
      const device = await storedDevice(db);
      if (!device) return;
      const last = await getCursor(db, device.id, 'steps');
      if (!readingDue(last)) {
        log(`Lectura automática: no hace falta, la última terminó a las ${time(last!)}`);
        return;
      }
      // ponytail: the screen does not reload when that reading ends; pulling down or coming back shows it.
      if (isHolding() && !isLinked()) {
        log('Lectura automática: la conexión permanente lee al conectarse');
        return;
      }
      await update(false);
    } catch (failure) {
      log(`Lectura automática: ${errorText(failure)}`);
      setAutoError(readableError(failure));
    }
  };

  const pull = () => {
    if (busy) return;
    setPulled(true);
    void show(daysAgo, update).finally(() => setPulled(false));
  };

  // The listener lives as long as the screen: it must see the day shown and the session of now, not of the mount.
  const onReturn = useRef(() => undefined as unknown);
  onReturn.current = () => show(daysAgo, autoUpdate);
  useEffect(() => {
    void show(shownFirst, autoUpdate);
    // A background run may have read and sent while the app was away.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void onReturn.current());
    return () => sub.remove();
  }, []);

  // Logging in does not send anything: the status says there is something left to send.
  const unsent = day ? day.pending.minutes + day.pending.nights + day.pending.workouts - day.pending.rejected : 0;
  const date = day ? new Date(day.from).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const lowBattery = day?.battery && day.battery.percent < LOW_BATTERY ? day.battery : undefined;
  const refresh = () => void show(daysAgo, update);
  return (
    <Screen
      title={texts.title}
      back={onBack && { label: 'Ajustes', onPress: onBack }}
      scrollRef={scrollRef}
      aside={
        kind === 'band' && (
          <>
            {/* Reading per connection is the normal case when the permanent link is off: nothing to say. */}
            {link.startsWith('○ Se conecta') ? null : (
              <Label size="note" color={link === LINKED ? colors.action : colors.text2}>
                {link}
              </Label>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={busy ? 'Actualizando' : 'Actualizar'}
              accessibilityState={{ disabled: busy, busy }}
              onPress={refresh}
              disabled={busy}
              style={[styles.refresh, { backgroundColor: colors.surface }]}
            >
              {busy ? <ActivityIndicator color={colors.action} /> : <Text style={{ color: colors.action, fontSize: 22 }}>⟳</Text>}
            </Pressable>
          </>
        )
      }
      refreshControl={
        kind === 'band' ? (
          <RefreshControl refreshing={pulled} onRefresh={pull} colors={[colors.action]} progressBackgroundColor={colors.surface} />
        ) : undefined
      }
    >
      {kind === 'simulated' && (
        <Card style={{ borderLeftWidth: 4, borderLeftColor: '#fbb315' }}>
          <Label size="note">{texts.notice}</Label>
        </Card>
      )}
      <View style={styles.row}>
        <Arrow label="Día anterior" glyph="‹" onPress={() => void show(daysAgo + 1)} disabled={busy || !day?.stored.first || day.stored.first >= day.from} />
        <Label style={styles.date}>{date}</Label>
        <Arrow label="Día siguiente" glyph="›" onPress={() => void show(daysAgo - 1)} disabled={busy || daysAgo === 0} />
      </View>
      <View style={styles.status} accessibilityLiveRegion="polite">
        {!session ? (
          <Pressable onPress={onLogin} accessibilityRole="button" hitSlop={12}>
            <Label size="note" color={colors.action}>
              Sin cuenta: entrá para enviar
            </Label>
          </Pressable>
        ) : autoError ? (
          <Label size="note" color={colors.error} style={styles.fill}>
            Lectura automática: {autoError}
          </Label>
        ) : (
          <Label size="note" muted style={styles.fill}>
            {[day?.stored.last && `Último dato ${time(day.stored.last)}`, day && (unsent ? plural(unsent, 'dato sin enviar', 'datos sin enviar') : 'todo enviado')]
              .filter(Boolean)
              .join(' · ')}
          </Label>
        )}
        {session && unsent > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Enviar ${plural(unsent, 'dato', 'datos')}`}
            onPress={() => void show(daysAgo, async () => setResult(await send(session)))}
            disabled={busy}
            hitSlop={12}
          >
            <Label size="note" color={busy ? colors.text2 : colors.action}>
              Enviar
            </Label>
          </Pressable>
        )}
        {busy && kind === 'simulated' && <ActivityIndicator accessibilityLabel="Trabajando" color={colors.action} />}
      </View>
      {lowBattery && <Pill tone="error">{describeBattery(lowBattery)}</Pill>}
      {kind === 'simulated' && <Action title="Generar hasta ahora" onPress={() => void show(daysAgo, generate)} disabled={busy} />}
      {result && <Label size="note" muted>{result}</Label>}
      {error && (
        <Label size="note" color={colors.error} style={styles.alert}>
          {error}
        </Label>
      )}
      {day && <DayDetail day={day} empty={texts.empty} emptyDay={texts.emptyDay} scrollRef={scrollRef} onWorkouts={onWorkouts} />}
    </Screen>
  );
}

function Arrow({ label, glyph, onPress, disabled }: { label: string; glyph: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={[styles.arrow, { backgroundColor: colors.surface, opacity: disabled ? 0.35 : 1 }]}
    >
      <Text style={{ color: colors.text, fontSize: 24 }}>{glyph}</Text>
    </Pressable>
  );
}

function Metric({
  title,
  color,
  value,
  detail,
  children,
  spoken,
}: {
  title: string;
  color: string;
  value?: string;
  detail?: string;
  children?: ReactNode;
  /** What `children` say to a screen reader. */
  spoken?: string;
}) {
  const { colors } = useTheme();
  return (
    <Card accessible accessibilityLabel={`${title}: ${value ?? NO_DATA}${detail ? `, ${detail}` : ''}${spoken ? `. ${spoken}` : ''}`}>
      <View style={styles.metricTitle}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Label size="note" muted>
          {title}
        </Label>
      </View>
      {value ? <Label size="title">{value}</Label> : <Label color={colors.text2}>{NO_DATA}</Label>}
      {detail && (
        <Label size="note" muted>
          {detail}
        </Label>
      )}
      {children}
    </Card>
  );
}

const STAGES: Record<StageShare['stage'], string> = {
  deep: 'Profundo',
  light: 'Liviano',
  rem: 'REM',
  awake: 'Despierto',
  other: 'Sin clasificar',
};
const describeStages = (stages?: StageShare[]) =>
  stages ? stages.map((s) => `${STAGES[s.stage]} ${duration(s.ms)}`).join(', ') : 'Sin etapas';

/** The night's averages, labelled as the web's sleep view; a value the band did not send stays "—", never 0. */
const nightVitals = (night: NonNullable<Day['night']>) => {
  const show = (value: number | null, unit = '') =>
    value === null ? '—' : `${value.toLocaleString('es-AR', { maximumFractionDigits: 1 })}${unit}`;
  return [
    ['FC promedio durmiendo', show(night.avg_heart_rate, ' lpm')],
    ['HRV promedio', show(night.avg_hrv, ' ms')],
    ['SpO2 promedio', show(night.avg_spo2, ' %')],
    ['Respiraciones por minuto', show(night.avg_breath_rate)],
  ] as const;
};

function Vitals({ night }: { night: NonNullable<Day['night']> }) {
  return (
    <View style={styles.vitals}>
      {nightVitals(night).map(([label, value]) => (
        <View key={label} style={styles.vital}>
          <Label size="note" muted>
            {label}
          </Label>
          <Label size="note">{value}</Label>
        </View>
      ))}
    </View>
  );
}

/** A bar with the share of each stage and the time in each; a night without stages says so, without a bar. */
function Stages({ stages }: { stages?: StageShare[] }) {
  const { colors } = useTheme();
  if (!stages) return <Label size="note" muted>Sin etapas</Label>;
  const color = (stage: StageShare['stage']) =>
    ({ deep: colors.sleep, light: colors.sleep, rem: colors.sleep, awake: colors.text2, other: colors.missing })[stage];
  const opacity = (stage: StageShare['stage']) => ({ deep: 1, light: 0.55, rem: 0.3, awake: 1, other: 1 })[stage];
  return (
    <>
      <View style={[styles.stageBar, { backgroundColor: colors.missing }]}>
        {stages.map((s) => (
          <View key={s.stage} style={{ flex: s.share, backgroundColor: color(s.stage), opacity: opacity(s.stage) }} />
        ))}
      </View>
      {stages.map((s) => (
        <View key={s.stage} style={styles.metricTitle}>
          <View style={[styles.dot, { backgroundColor: color(s.stage), opacity: opacity(s.stage) }]} />
          <Label size="note" style={styles.stageName}>
            {STAGES[s.stage]}
          </Label>
          <Label size="note" muted>
            {duration(s.ms)}
          </Label>
        </View>
      ))}
    </>
  );
}

/** A day chart: the scale on the left, the columns, and the hours below. */
function DayChart({ label, top, bottom, children }: { label: string; top: string; bottom: string; children: ReactNode }) {
  return (
    <View accessible accessibilityLabel={label} style={styles.chart}>
      <View style={styles.chartScale}>
        <Label size="note" muted>
          {top}
        </Label>
        <Label size="note" muted>
          {bottom}
        </Label>
      </View>
      <View style={{ flex: 1 }}>
        <View style={[styles.chartArea, { height: CHART_HEIGHT }]}>{children}</View>
        <View style={styles.chartHours}>
          {HOURS.map((hour) => (
            <Label key={hour} size="note" muted>
              {hour}
            </Label>
          ))}
        </View>
      </View>
    </View>
  );
}

/**
 * One column per span of the day, from its lowest to its highest heart rate. A past span without a measurement is grey
 * (no data, never 0); a span that has not happened yet is empty.
 */
function HeartChart({ day }: { day: Day }) {
  const { colors } = useTheme();
  const { heartRate, from, until } = day;
  const low = Math.min(...heartRate.map((s) => s.min));
  const high = Math.max(...heartRate.map((s) => s.max));
  // A little room above and below, so the extremes do not touch the edges.
  const bottom = low - 5;
  const range = high + 5 - bottom;
  const y = (value: number) => ((value - bottom) / range) * CHART_HEIGHT;
  const spans = Array.from({ length: Math.ceil((24 * HOUR) / HEART_SPAN) }, (_, i) => from + i * HEART_SPAN);
  return (
    <DayChart
      label={`Gráfico de frecuencia cardíaca cada 15 minutos: de ${low} a ${high} lpm, ${heartRate.length} tramos con datos`}
      top={String(high)}
      bottom={String(low)}
    >
      {spans.map((start) => {
        const span = heartRate.find((s) => s.start === start);
        return (
          <View key={start} style={[styles.chartColumn, !span && start < until && { backgroundColor: colors.missing }]}>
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
  );
}

const describeSteps = (measured: HourSummary[], highest: number) =>
  `Gráfico de pasos por hora: hasta ${highest.toLocaleString('es-AR')} en una hora, ${plural(measured.length, 'hora con datos', 'horas con datos')}`;

/**
 * One column per hour of the day with its steps (per-minute deltas summed by `readHours`). A past hour without a
 * measured minute is grey (no data, never 0); an hour measured at 0 steps is an empty column; a future hour is empty.
 */
function StepsChart({ day, measured, highest }: { day: Day; measured: HourSummary[]; highest: number }) {
  const { colors } = useTheme();
  return (
    <DayChart label={describeSteps(measured, highest)} top={highest.toLocaleString('es-AR')} bottom="0">
      {Array.from({ length: 24 }, (_, i) => {
        const start = day.from + i * HOUR;
        const hour = measured.find((h) => h.start === start);
        return (
          <View key={start} style={[styles.chartColumn, !hour && start < day.until && { backgroundColor: colors.missing }]}>
            {hour && (
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: ((hour.steps ?? 0) / highest) * CHART_HEIGHT,
                  borderRadius: 2,
                  backgroundColor: colors.steps,
                }}
              />
            )}
          </View>
        );
      })}
    </DayChart>
  );
}

type GroupKey = 'activity' | 'sleep' | 'heart';
interface Tile {
  label: string;
  value?: string;
  group: GroupKey;
}

/** The day at a glance: three tiles per row, each one scrolls to its detail. Absent says "—", never 0. */
function Tiles({ tiles, onPress }: { tiles: Tile[]; onPress: (group: GroupKey) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => (
        <Pressable
          key={tile.label}
          accessibilityRole="button"
          accessibilityLabel={`${tile.label}: ${tile.value ?? NO_DATA}`}
          accessibilityHint="Va al detalle"
          onPress={() => onPress(tile.group)}
          style={({ pressed }) => [styles.tile, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit style={[type.title, { color: tile.value ? colors.text : colors.text2 }]}>
            {tile.value ?? '—'}
          </Text>
          <Label size="note" muted>
            {tile.label}
          </Label>
        </Pressable>
      ))}
    </View>
  );
}

function Group({ title, onLayout, children }: { title: string; onLayout: (event: LayoutChangeEvent) => void; children: ReactNode }) {
  return (
    <View style={styles.group} onLayout={onLayout}>
      <SectionHeader title={title} />
      {children}
    </View>
  );
}

function DayDetail({
  day,
  empty,
  emptyDay,
  scrollRef,
  onWorkouts,
}: {
  day: Day;
  empty: string;
  emptyDay?: string;
  scrollRef: RefObject<ScrollViewInstance | null>;
  onWorkouts?: () => void;
}) {
  const { colors } = useTheme();
  /** Where each group starts in the scroll, for the tiles. */
  const at = useRef<Partial<Record<GroupKey, number>>>({});
  const { hours, stored, night, pending } = day;
  if (stored.minutes === 0) return <Label muted>{empty}</Label>;
  if (emptyDay && hours.length === 0 && !night) return <Label muted>{emptyDay}</Label>;

  const steps = hours.filter((h) => h.stepMinutes > 0);
  const heart = hours.filter((h) => h.heartRateMinutes > 0);
  const calories = hours.filter((h) => h.calories !== undefined);
  const stress = hours.filter((h) => h.stressCount > 0);
  const spo2 = hours.filter((h) => h.spo2Count > 0);
  const highest = Math.max(1, ...steps.map((h) => h.steps ?? 0));
  const coverage = heartRateCoverage(hours, day.from, day.until);
  const all = Array.from({ length: Math.ceil((day.until - day.from) / HOUR) }, (_, i) => {
    const start = day.from + i * HOUR;
    return hours.find((h) => h.start === start) ?? { start, stepMinutes: 0, heartRateMinutes: 0, stressCount: 0, spo2Count: 0 };
  });

  const stepCount = steps.length ? sum(steps.map((h) => h.steps ?? 0)).toLocaleString('es-AR') : undefined;
  const kcalCount = calories.length ? kcal(sum(calories.map((h) => h.calories!))).toLocaleString('es-AR') : undefined;
  const stressRange = stress.length ? range(Math.min(...stress.map((h) => h.stressMin!)), Math.max(...stress.map((h) => h.stressMax!))) : undefined;
  const spo2Range = spo2.length ? `${range(Math.min(...spo2.map((h) => h.spo2Min!)), Math.max(...spo2.map((h) => h.spo2Max!)))} %` : undefined;
  const heartRange = heart.length ? range(Math.min(...heart.map((h) => h.heartRateMin!)), Math.max(...heart.map((h) => h.heartRateMax!))) : undefined;
  const tiles: Tile[] = [
    { label: 'pasos', value: stepCount, group: 'activity' },
    { label: night?.sleep_score != null ? `sueño · ${night.sleep_score}` : 'sueño', value: night && duration(night.end_at - night.start_at, true), group: 'sleep' },
    { label: 'FC lpm', value: heartRange, group: 'heart' },
    { label: 'kcal', value: kcalCount, group: 'activity' },
    { label: 'estrés', value: stressRange, group: 'heart' },
    { label: 'SpO2', value: spo2Range, group: 'heart' },
  ];
  const place = (group: GroupKey) => (event: LayoutChangeEvent) => {
    at.current[group] = event.nativeEvent.layout.y;
  };
  const jump = (group: GroupKey) => scrollRef.current?.scrollTo({ y: Math.max(0, (at.current[group] ?? 0) - 8), animated: true });

  return (
    <>
      <Tiles tiles={tiles} onPress={jump} />
      <Group title="Actividad" onLayout={place('activity')}>
        <Metric
          title="Pasos"
          color={colors.steps}
          {...(stepCount ? { value: stepCount, detail: plural(sum(steps.map((h) => h.stepMinutes)), 'minuto medido', 'minutos medidos'), spoken: describeSteps(steps, highest) } : {})}
        >
          {steps.length > 0 && <StepsChart day={day} measured={steps} highest={highest} />}
        </Metric>
        <Metric title="Calorías" color={colors.steps} {...(kcalCount ? { value: `${kcalCount} kcal`, detail: 'según la pulsera' } : {})} />
        {day.workouts.length > 0 && (
          <Card>
            <View style={styles.metricTitle}>
              <View style={[styles.dot, { backgroundColor: colors.steps }]} />
              <Label size="note" muted>
                Ejercicios
              </Label>
            </View>
            {day.workouts.map((w) => (
              <LinkRow
                key={w.start_at}
                title={workoutName(w.activity_code ?? undefined)}
                detail={`${time(w.start_at)} · ${w.duration_seconds === null ? 'duración sin datos' : workoutDuration(w.duration_seconds)} · ${
                  w.calories_raw === null ? 'kcal sin datos' : `${w.calories_raw} kcal`
                }`}
                onPress={onWorkouts ?? (() => undefined)}
                disabled={!onWorkouts}
              />
            ))}
          </Card>
        )}
      </Group>
      <Group title={day.until - day.from < 24 * HOUR ? 'Sueño · anoche' : 'Sueño'} onLayout={place('sleep')}>
        <Metric
          title="Sueño"
          color={colors.sleep}
          {...(night
            ? {
                value: duration(night.end_at - night.start_at),
                detail: `${time(night.start_at)} a ${time(night.end_at)} · puntaje ${night.sleep_score ?? NO_DATA}`,
                spoken: `${nightVitals(night)
                  .map(([label, value]) => `${label}: ${value}`)
                  .join(', ')}. ${describeStages(day.stages)}`,
              }
            : {})}
        >
          {night && <Stages stages={day.stages} />}
          {night && <Vitals night={night} />}
        </Metric>
      </Group>
      <Group title="Corazón y estrés" onLayout={place('heart')}>
        <Metric
          title="Frecuencia cardíaca"
          color={colors.heart}
          {...(heartRange ? { value: `${heartRange} lpm`, detail: `mínima y máxima · FC en ${coverage.withHeartRate} de ${coverage.elapsed} horas` } : {})}
        >
          {day.heartRate.length > 0 && <HeartChart day={day} />}
        </Metric>
        <Metric
          title="Estrés"
          color={colors.sleep}
          {...(stressRange ? { value: stressRange, detail: `puntaje de la pulsera, mínimo y máximo · ${plural(sum(stress.map((h) => h.stressCount)), 'medición', 'mediciones')}` } : {})}
        />
        <Metric
          title="SpO2"
          color={colors.heart}
          {...(spo2Range ? { value: spo2Range, detail: `oxígeno en sangre, mínimo y máximo · ${plural(sum(spo2.map((h) => h.spo2Count)), 'medición', 'mediciones')}` } : {})}
        />
      </Group>
      {pending.rejected > 0 && (
        <Label size="note" color={colors.error}>
          {plural(pending.rejected, 'dato no se pudo enviar', 'datos no se pudieron enviar')}: tienen un valor que la API no acepta. Siguen guardados en el teléfono.
        </Label>
      )}
      {stored.interrupted > 0 && (
        <Label size="note" muted>
          Un envío se interrumpió sin respuesta: se puede reintentar a los 5 minutos.
        </Label>
      )}
      <Card>
        <Disclosure title="Por hora" summary="Pasos y FC mínima–máxima de cada hora">
          {all.map((h) => (
            <View
              key={h.start}
              style={styles.hour}
              accessible
              accessibilityLabel={`${time(h.start)}: ${h.stepMinutes ? `${h.steps} pasos` : NO_DATA}${h.heartRateMinutes ? `, FC ${h.heartRateMin} a ${h.heartRateMax}` : ''}`}
            >
              <Label size="note" muted style={styles.label}>
                {time(h.start)}
              </Label>
              <View style={[styles.track, !h.stepMinutes && { backgroundColor: colors.missing, paddingHorizontal: 6 }]}>
                {h.stepMinutes ? (
                  <View style={[styles.bar, { backgroundColor: colors.steps, width: `${((h.steps ?? 0) / highest) * 100}%` }]} />
                ) : (
                  <Label size="note" muted>
                    {NO_DATA}
                  </Label>
                )}
              </View>
              <Label size="note" style={styles.value}>
                {h.stepMinutes ? h.steps : '—'}
              </Label>
              <Label size="note" style={styles.value}>
                {h.heartRateMinutes ? `${h.heartRateMin}–${h.heartRateMax}` : '—'}
              </Label>
            </View>
          ))}
          <Label size="note" muted>
            Columnas: hora, pasos y FC mínima–máxima en lpm.
          </Label>
          <Label size="note" muted>
            Guardado en el teléfono: {plural(stored.minutes, 'minuto', 'minutos')}.
            {stored.last === null ? '' : ` Último dato: ${new Date(stored.last).toLocaleDateString('es-AR')} ${time(stored.last)}.`}
          </Label>
        </Disclosure>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  fill: { flex: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 },
  refresh: { width: 48, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '30%', flexGrow: 1, borderRadius: 16, padding: 12, minHeight: 72, justifyContent: 'center' },
  group: { gap: 12 },
  date: { flex: 1, textAlign: 'center', fontWeight: '600' },
  arrow: { width: 48, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  alert: { fontWeight: '600' },
  metricTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 999 },
  hour: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26 },
  label: { width: 44, fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 18, justifyContent: 'center', borderRadius: 4 },
  bar: { height: 14, borderRadius: 4 },
  value: { width: 60, textAlign: 'right', fontVariant: ['tabular-nums'] },
  stageBar: { flexDirection: 'row', height: 12, borderRadius: 999, overflow: 'hidden', marginVertical: 6 },
  stageName: { width: 96 },
  vitals: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, marginTop: 8 },
  vital: { width: '50%' },
  chart: { flexDirection: 'row', gap: 8, marginTop: 12 },
  chartScale: { height: 120, justifyContent: 'space-between' },
  chartArea: { flexDirection: 'row', alignItems: 'stretch' },
  chartColumn: { flex: 1, marginHorizontal: 0.5, borderRadius: 2 },
  chartHours: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
