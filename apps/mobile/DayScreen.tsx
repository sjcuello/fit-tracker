// One day as it is stored on this phone: the readings of the band, or the ones the simulator invents. Each kind has its
// own database. Laid out as openspec/changes/today-ui-redesign, today-no-tiles and today-no-hourly-table: a compact
// header, today's goals, and the detail in groups (activity, sleep, heart and stress), each with its chart.

import { mifflinStJeor } from '@fit-tracker/algorithms';
import { kcal, workoutDuration, workoutName, type Profile } from '@fit-tracker/contracts';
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
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, RefreshControl, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { storedSession, type Session } from './api';
import { isHolding, isLinked, readPairedBand, storedBattery, type BatteryReading } from './band';
import { LINKED, useLinkText } from './BandCard';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { log } from './log';
import { batched, DAY_KINDS, describeSync, nextUpload, plural, storedDevice, syncDay, time, type DayKind } from './syncDay';
import { DayPicker } from './DayPicker';
import { GoalsSummary } from './Goals';
import { healthRange, roundedKcal, type Basal, type RangeKind } from './healthRanges';
import { useTheme } from './theme';
import { storedProfile } from './weather';
import { Action, Card, Label, LinkRow, Pill, Screen, SectionHeader, useNotice } from './ui';

/** One value when both ends are equal. */
const range = (low: number, high: number) => (low === high ? String(low) : `${low}–${high}`);

const SEED = 1;
/** Simulated days. Yesterday too: the night that ends today starts there. */
const DAYS = 2;
const HOUR = 3_600_000;
/** One column of the heart rate chart. */
const HEART_SPAN = 15 * 60_000;
const CHART_HEIGHT = 120;
const DAY_MS = 86_400_000;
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
  onGoals,
  daysAgo: shownFirst = 0,
}: {
  kind: DayKind;
  /** The day shown first, counted back from today. */
  daysAgo?: number;
  session?: Session;
  onSession: (session?: Session) => void;
  onLogin: () => void;
  /** Shows "‹ Yo" above the title. */
  onBack?: () => void;
  /** Opens Ejercicio from a workout of the day. */
  onWorkouts?: () => void;
  /** Opens Objetivos from the goals summary, shown only on today. */
  onGoals?: () => void;
}) {
  const { colors } = useTheme();
  const link = useLinkText();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const texts = TEXTS[kind];
  const [daysAgo, setDaysAgo] = useState(shownFirst);
  const [day, setDay] = useState<Day>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string>();
  const notify = useNotice();
  const [autoError, setAutoError] = useState<string>();
  const [pulled, setPulled] = useState(false);

  const show = async (shown: number, before?: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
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
    // A brief notice, only when asked: the details stay in the live log. Shown before sending: without a connection
    // the reading is safe in the phone anyway.
    if (ask) notify(`Pulsera leída: ${plural(reading.saved, 'minuto nuevo', 'minutos nuevos')}`);
    if (session) {
      const sent = await send(session, ask, batch);
      if (ask) notify(sent);
    }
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
      // The link can drop between the check above and the reading: it reads on reconnecting, so it is no error.
      if (isHolding() && !isLinked()) return;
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
  const lowBattery = day?.battery && day.battery.percent < LOW_BATTERY ? day.battery : undefined;
  const refresh = () => void show(daysAgo, update);
  return (
    <Screen
      title={texts.title}
      back={onBack && { label: 'Yo', onPress: onBack }}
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
              style={styles.refresh}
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
      {day && <DayPicker selected={day.from} first={day.stored.first ?? undefined} disabled={busy} onPick={(shown) => void show(shown)} />}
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
            onPress={() => void show(daysAgo, async () => notify(await send(session)))}
            disabled={busy}
            hitSlop={16}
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
      {error && (
        <Label size="note" color={colors.error} style={styles.alert}>
          {error}
        </Label>
      )}
      {day && <DayDetail day={day} empty={texts.empty} emptyDay={texts.emptyDay} onWorkouts={onWorkouts} onGoals={daysAgo === 0 ? onGoals : undefined} />}
    </Screen>
  );
}

function Metric({
  title,
  color,
  value,
  detail,
  children,
  spoken,
  info,
  age,
  basal,
}: {
  title: string;
  color: string;
  value?: string;
  detail?: string;
  children?: ReactNode;
  /** What `children` say to a screen reader. */
  spoken?: string;
  /** The reference ranges behind the ⓘ, if any. */
  info?: RangeKind;
  age?: number;
  basal?: Basal;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const range = info && healthRange(info, age, basal);
  return (
    <Card>
      {/* The card is read as one; the ⓘ stays outside it, so a screen reader can reach it. */}
      <View accessible accessibilityLabel={`${title}: ${value ?? NO_DATA}${detail ? `, ${detail}` : ''}${spoken ? `. ${spoken}` : ''}`}>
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
      </View>
      {range && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Valores de referencia de ${title.toLowerCase()}`}
          accessibilityState={{ expanded: open }}
          // 18 dp drawn, 48 dp to touch.
          hitSlop={15}
          onPress={() => setOpen(!open)}
          style={[styles.info, { borderColor: open ? colors.action : colors.text2 }]}
        >
          <Text style={[styles.infoGlyph, { color: open ? colors.action : colors.text2 }]}>i</Text>
        </Pressable>
      )}
      {range && open && (
        <View accessible style={[styles.infoPanel, { backgroundColor: colors.surface2 }]}>
          {range.lines.map((line) => (
            <Label key={line} size="note">
              {line}
            </Label>
          ))}
          <Label size="note" muted>
            Fuente: {range.source} Referencias generales, no un diagnóstico.
          </Label>
        </View>
      )}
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
 * One column per span of the day (15 min for heart rate, an hour for stress and SpO2), from its lowest to its highest
 * value. A past span without a measurement is grey (no data, never 0); a span that has not happened yet is empty.
 */
function RangeChart({
  day,
  spans,
  span,
  pad,
  color,
  label,
}: {
  day: Day;
  spans: { start: number; min: number; max: number }[];
  span: number;
  /** Room above and below, so the extremes do not touch the edges. */
  pad: number;
  color: string;
  label: string;
}) {
  const { colors } = useTheme();
  const low = Math.min(...spans.map((s) => s.min));
  const high = Math.max(...spans.map((s) => s.max));
  const bottom = low - pad;
  const y = (value: number) => ((value - bottom) / (high + pad - bottom)) * CHART_HEIGHT;
  const starts = Array.from({ length: Math.ceil((24 * HOUR) / span) }, (_, i) => day.from + i * span);
  return (
    <DayChart label={label} top={String(high)} bottom={String(low)}>
      {starts.map((start) => {
        const s = spans.find((x) => x.start === start);
        return (
          <View key={start} style={[styles.chartColumn, !s && start < day.until && { backgroundColor: colors.missing }]}>
            {s && (
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: y(s.min),
                  height: Math.max(3, y(s.max) - y(s.min)),
                  borderRadius: 2,
                  backgroundColor: color,
                }}
              />
            )}
          </View>
        );
      })}
    </DayChart>
  );
}

const describeHours = (name: string, unit: string, measured: number, highest: number) =>
  `Gráfico de ${name} por hora: hasta ${highest.toLocaleString('es-AR')}${unit} en una hora, ${plural(measured, 'hora con datos', 'horas con datos')}`;

/**
 * One column per hour of the day with `value` (steps or kcal, summed by `readHours`). A past hour without a measured
 * minute is grey (no data, never 0); an hour measured at 0 is an empty column; a future hour is empty.
 */
function HourBars({ day, measured, value, color, label }: { day: Day; measured: HourSummary[]; value: (h: HourSummary) => number; color: string; label: string }) {
  const { colors } = useTheme();
  const highest = Math.max(1, ...measured.map(value));
  return (
    <DayChart label={label} top={highest.toLocaleString('es-AR')} bottom="0">
      {Array.from({ length: 24 }, (_, i) => {
        const start = day.from + i * HOUR;
        const hour = measured.find((h) => h.start === start);
        return (
          <View key={start} style={[styles.chartColumn, !hour && start < day.until && { backgroundColor: colors.missing }]}>
            {hour && (
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: (value(hour) / highest) * CHART_HEIGHT, borderRadius: 2, backgroundColor: color }} />
            )}
          </View>
        );
      })}
    </DayChart>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <SectionHeader title={title} />
      {children}
    </View>
  );
}

function DayDetail({
  day,
  empty,
  emptyDay,
  onWorkouts,
  onGoals,
}: {
  day: Day;
  empty: string;
  emptyDay?: string;
  onWorkouts?: () => void;
  onGoals?: () => void;
}) {
  const { colors } = useTheme();
  const [profile, setProfile] = useState<Profile>();
  useEffect(() => {
    void storedProfile().then(setProfile);
  }, []);
  const age = profile?.birthYear ? new Date().getFullYear() - profile.birthYear : undefined;
  const basalKcal = mifflinStJeor({ weightKg: profile?.weightKg ?? null, heightCm: profile?.heightCm ?? null, age: age ?? null, sex: profile?.sex ?? null });
  const basal: Basal =
    basalKcal === undefined
      ? { missing: (['peso', 'altura', 'año de nacimiento', 'sexo'] as const).filter((_, i) => [profile?.weightKg, profile?.heightCm, age, profile?.sex][i] == null) }
      : { kcal: basalKcal };
  const { hours, stored, night, pending } = day;
  if (stored.minutes === 0) return <Label muted>{empty}</Label>;
  if (emptyDay && hours.length === 0 && !night) return <Label muted>{emptyDay}</Label>;

  const steps = hours.filter((h) => h.stepMinutes > 0);
  const heart = hours.filter((h) => h.heartRateMinutes > 0);
  const calories = hours.filter((h) => h.calories !== undefined);
  const stress = hours.filter((h) => h.stressCount > 0);
  const spo2 = hours.filter((h) => h.spo2Count > 0);
  const coverage = heartRateCoverage(hours, day.from, day.until);

  const highest = Math.max(1, ...steps.map((h) => h.steps ?? 0));
  const kcalTop = Math.max(1, ...calories.map((h) => kcal(h.calories!)));
  // The cards are read as one: the chart's description goes in what the screen reader hears.
  const stepsSpoken = describeHours('pasos', '', steps.length, highest);
  const kcalSpoken = describeHours('calorías', ' kcal', calories.length, kcalTop);
  const stressSpoken = `Gráfico de estrés por hora, ${plural(stress.length, 'hora con datos', 'horas con datos')}`;
  const spo2Spoken = `Gráfico de SpO2 por hora, ${plural(spo2.length, 'hora con datos', 'horas con datos')}`;
  const stepTotal = steps.length ? sum(steps.map((h) => h.steps ?? 0)) : undefined;
  const kcalTotal = calories.length ? kcal(sum(calories.map((h) => h.calories!))) : undefined;
  const stepCount = stepTotal?.toLocaleString('es-AR');
  const kcalCount = kcalTotal?.toLocaleString('es-AR');
  // The band counts activity only: the basal of the hours already gone is added, never with a day without calories.
  const dayShare = Math.min(1, (day.until - day.from) / DAY_MS);
  const totalLine =
    basalKcal !== undefined && kcalTotal !== undefined
      ? `Gasto total estimado ${dayShare < 1 ? 'hasta ahora' : 'del día'}: unas ${roundedKcal(basalKcal * dayShare + kcalTotal)} kcal (${roundedKcal(basalKcal * dayShare)} de basal y ${kcalCount} de actividad)`
      : undefined;
  const stressRange = stress.length ? range(Math.min(...stress.map((h) => h.stressMin!)), Math.max(...stress.map((h) => h.stressMax!))) : undefined;
  const spo2Range = spo2.length ? `${range(Math.min(...spo2.map((h) => h.spo2Min!)), Math.max(...spo2.map((h) => h.spo2Max!)))} %` : undefined;
  const heartRange = heart.length ? range(Math.min(...heart.map((h) => h.heartRateMin!)), Math.max(...heart.map((h) => h.heartRateMax!))) : undefined;
  return (
    <>
      {onGoals && <GoalsSummary steps={stepTotal} kcal={kcalTotal} onPress={onGoals} />}
      <Group title="Actividad">
        <Metric
          title="Pasos"
          info="steps"
          age={age}
          color={colors.steps}
          {...(stepCount ? { value: stepCount, detail: plural(sum(steps.map((h) => h.stepMinutes)), 'minuto medido', 'minutos medidos'), spoken: stepsSpoken } : {})}
        >
          {steps.length > 0 && (
            <HourBars day={day} measured={steps} value={(h) => h.steps ?? 0} color={colors.steps} label={stepsSpoken} />
          )}
        </Metric>
        <Metric
          title="Calorías"
          info="calories"
          age={age}
          basal={basal}
          color={colors.steps}
          {...(kcalCount
            ? { value: `${kcalCount} kcal`, detail: `de actividad, según la pulsera · ${plural(calories.length, 'hora con datos', 'horas con datos')}`, spoken: [totalLine, kcalSpoken].filter(Boolean).join('. ') }
            : {})}
        >
          {totalLine && <Label size="note">{totalLine}</Label>}
          {calories.length > 0 && (
            <HourBars day={day} measured={calories} value={(h) => kcal(h.calories!)} color={colors.steps} label={kcalSpoken} />
          )}
        </Metric>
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
      <Group title={day.until - day.from < 24 * HOUR ? 'Sueño · anoche' : 'Sueño'}>
        <Metric
          title="Sueño"
          info="sleep"
          age={age}
          color={colors.sleep}
          {...(night
            ? {
                value: duration(night.end_at - night.start_at),
                detail: `${time(night.start_at)} a ${time(night.end_at)} · ${night.sleep_score === null ? 'puntaje sin datos' : `puntaje ${night.sleep_score} de 100`}`,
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
      <Group title="Corazón y estrés">
        <Metric
          title="Frecuencia cardíaca"
          info="heart"
          age={age}
          color={colors.heart}
          {...(heartRange ? { value: `${heartRange} lpm`, detail: `mínima y máxima · medida en ${coverage.withHeartRate} de ${coverage.elapsed} horas` } : {})}
        >
          {day.heartRate.length > 0 && (
            <RangeChart
              day={day}
              spans={day.heartRate}
              span={HEART_SPAN}
              pad={5}
              color={colors.heart}
              label={`Gráfico de frecuencia cardíaca cada 15 minutos: de ${Math.min(...day.heartRate.map((s) => s.min))} a ${Math.max(...day.heartRate.map((s) => s.max))} lpm, ${day.heartRate.length} tramos con datos`}
            />
          )}
        </Metric>
        <Metric
          title="Estrés"
          info="stress"
          age={age}
          color={colors.sleep}
          {...(stressRange ? { value: stressRange, detail: `nivel según la pulsera, mínimo y máximo · ${plural(sum(stress.map((h) => h.stressCount)), 'medición', 'mediciones')}`, spoken: stressSpoken } : {})}
        >
          {stress.length > 0 && (
            <RangeChart
              day={day}
              spans={stress.map((h) => ({ start: h.start, min: h.stressMin!, max: h.stressMax! }))}
              span={HOUR}
              pad={5}
              color={colors.sleep}
              label={stressSpoken}
            />
          )}
        </Metric>
        <Metric
          title="SpO2"
          info="spo2"
          age={age}
          color={colors.heart}
          {...(spo2Range ? { value: spo2Range, detail: `oxígeno en sangre, mínimo y máximo · ${plural(sum(spo2.map((h) => h.spo2Count)), 'medición', 'mediciones')}`, spoken: spo2Spoken } : {})}
        >
          {spo2.length > 0 && (
            <RangeChart
              day={day}
              spans={spo2.map((h) => ({ start: h.start, min: h.spo2Min!, max: h.spo2Max! }))}
              span={HOUR}
              pad={1}
              color={colors.heart}
              label={spo2Spoken}
            />
          )}
        </Metric>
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
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 24 },
  refresh: { width: 48, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  group: { gap: 12 },
  alert: { fontWeight: '600' },
  metricTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { position: 'absolute', top: 18, right: 18, width: 18, height: 18, borderRadius: 9, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  infoGlyph: { fontSize: 11, fontWeight: '700', lineHeight: 13 },
  infoPanel: { borderRadius: 10, padding: 12, gap: 6, marginTop: 8 },
  dot: { width: 10, height: 10, borderRadius: 999 },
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
