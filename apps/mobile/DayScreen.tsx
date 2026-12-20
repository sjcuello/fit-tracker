// One day as it is stored on this phone: the readings of the band, or the ones the simulator invents.
// Each kind has its own database.

import { saveSimulation, simulate } from '@fit-tracker/simulator';
import { pendingSync, readableError, readHours, syncOwner, upsertDevice, type HourSummary, type PendingSync } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { storedSession, type Session } from './api';
import { INTERVAL_MINUTES, isAvailable, isOn, lastRun, setOn } from './background';
import type { BackgroundRun } from '@fit-tracker/storage';
import { readPairedBand } from './band';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { log } from './log';
import { DAY_KINDS, describeSync, plural, storedDevice, syncDay, type DayKind } from './syncDay';
import { useTheme } from './theme';
import { Action, Card, Label, Pill, Screen } from './ui';

const SEED = 1;
/** Simulated days. Yesterday too: the night that ends today starts there. */
const DAYS = 2;
const HOUR = 3_600_000;
const ADDRESS = 'simulator';
const NO_DATA = 'Sin datos';
const TEXTS = {
  band: {
    title: 'Hoy',
    notice: '',
    empty: 'Todavía no hay lecturas de la pulsera en este teléfono.',
  },
  simulated: {
    title: 'Datos simulados',
    notice: '⚠ Son inventados, no son mediciones de nadie. Se envían solo si lo pedís, y solo a la API de tu Mac.',
    empty: 'Todavía no hay datos simulados en este teléfono.',
  },
};

interface Day {
  from: number;
  /** End of the day, or now: later hours have not happened, they are not missing. */
  until: number;
  hours: HourSummary[];
  stored: { minutes: number; first: number | null; last: number | null; interrupted: number };
  pending: PendingSync;
  night?: { start_at: number; end_at: number; sleep_score: number | null };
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
    'SELECT start_at, end_at, sleep_score FROM sleep_sessions WHERE device_id = ? AND end_at >= ? AND end_at < ? ORDER BY end_at DESC LIMIT 1',
    [deviceId, from, until],
  );
  const hours = await readHours(db, deviceId, source, from, until);
  return { from, until, hours, stored, night, pending: await pendingSync(db, deviceId) };
}

async function generate(): Promise<void> {
  const db = await openLocalDatabase('simulator.db');
  const deviceId = await localDeviceId(db, ADDRESS);
  await upsertDevice(db, { id: deviceId, address: ADDRESS, model: `Simulator ${SEED}` });
  const until = Math.floor(Date.now() / 1000);
  await saveSimulation(db, deviceId, simulate({ seed: SEED, until, days: DAYS }), until);
}

export const time = (at: number) => {
  const date = new Date(at);
  return [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
};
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

const duration = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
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
}: {
  kind: DayKind;
  session?: Session;
  onSession: (session?: Session) => void;
  onLogin: () => void;
}) {
  const { colors } = useTheme();
  const texts = TEXTS[kind];
  const [daysAgo, setDaysAgo] = useState(0);
  const [day, setDay] = useState<Day>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<string>();

  const show = async (shown: number, before?: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      await before?.();
      setDay(await load(kind, shown));
      setDaysAgo(shown);
    } catch (failure) {
      log(`Error: ${failure instanceof Error ? failure.message : String(failure)}`);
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

  const send = async (session: Session): Promise<string> => {
    if (kind === 'band' && !session.synthetic) {
      const db = await openLocalDatabase(DAY_KINDS.band.database);
      if (!(await syncOwner(db)) && !(await confirmOwner(session.name))) return 'Envío: cancelado, no se envió nada';
    }
    const sent = describeSync(await syncDay(kind, session));
    log(sent);
    return sent;
  };

  const update = async () => {
    log('Actualizar: leyendo la pulsera…');
    const reading = await readPairedBand();
    const read =
      `Lectura: ${plural(reading.saved, 'minuto nuevo o corregido', 'minutos nuevos o corregidos')} desde el ` +
      `${new Date(reading.from * 1000).toLocaleDateString('es-AR')} ${time(reading.from * 1000)}` +
      (reading.malformed ? `, ${plural(reading.malformed, 'ilegible', 'ilegibles')}` : '') +
      (reading.sleepError ? `. Sueño sin leer (${readableError(reading.sleepError)})` : `. Noches: ${reading.nights.length}`);
    log(reading.sleepError ? `${read} [${reading.sleepError}]` : read);
    // Shown before sending: without a connection the reading is safe in the phone anyway.
    setResult(read);
    if (session) setResult(`${read}\n${await send(session)}`);
  };

  useEffect(() => {
    void show(0);
    // A background run may have read and sent while the app was away.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && void show(daysAgo));
    return () => sub.remove();
  }, []);

  // Logging in does not send anything: the status says there is something left to send.
  const unsent = day ? day.pending.minutes + day.pending.nights - day.pending.rejected : 0;
  const date = day ? new Date(day.from).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  return (
    <Screen title={texts.title}>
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
      <View style={styles.row}>
        {!session ? (
          <Pressable onPress={onLogin} accessibilityRole="button">
            <Pill>Sin cuenta: tocá para entrar y enviar</Pill>
          </Pressable>
        ) : unsent ? (
          <Pill>{plural(unsent, 'dato sin enviar', 'datos sin enviar')}</Pill>
        ) : (
          <Pill>{day?.stored.last ? `Al día · último dato ${time(day.stored.last)}` : 'Al día'}</Pill>
        )}
        {busy && <ActivityIndicator accessibilityLabel="Trabajando" color={colors.action} />}
      </View>
      {kind === 'band' && <Action title="Actualizar" onPress={() => void show(daysAgo, update)} disabled={busy} />}
      {kind === 'simulated' && <Action title="Generar hasta ahora" onPress={() => void show(daysAgo, generate)} disabled={busy} />}
      {session && unsent > 0 && (
        <Action kind="secondary" title={`Enviar (${unsent})`} onPress={() => void show(daysAgo, async () => setResult(await send(session)))} disabled={busy} />
      )}
      {result && <Label size="note" muted>{result}</Label>}
      {error && (
        <Label size="note" color={colors.error} style={styles.alert}>
          {error}
        </Label>
      )}
      {day && <DayDetail day={day} empty={texts.empty} />}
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

/** The periodic task: off by default, with what its last run did. */
export function BackgroundControl() {
  const { colors } = useTheme();
  const [state, setState] = useState<{ on: boolean; available: boolean; last?: BackgroundRun }>();
  const [error, setError] = useState<string>();
  const refresh = () =>
    Promise.all([isOn(), isAvailable(), lastRun()]).then(
      ([on, available, last]) => setState({ on, available, last }),
      (failure: unknown) => setError(String(failure)),
    );
  useEffect(() => {
    void refresh();
    // A run happens while the app is away: show it on return.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refresh());
    return () => sub.remove();
  }, []);
  if (error) return <Label color={colors.error}>Segundo plano: {error}</Label>;
  if (!state) return null;
  const toggle = () => setOn(!state.on).then(refresh, (failure: unknown) => setError(String(failure)));
  return (
    <>
      <Label>
        {!state.available
          ? 'Android no lo permite para esta app'
          : state.on
            ? `Lee y envía cada ${INTERVAL_MINUTES} min o más, con red`
            : 'Apagado: solo se lee al tocar «Actualizar»'}
      </Label>
      {state.last && (
        <Label size="note" color={state.last.ok ? colors.text2 : colors.error}>
          Última corrida: {new Date(state.last.at).toLocaleDateString('es-AR')} {time(state.last.at)}. {state.last.detail}
        </Label>
      )}
      <Action kind="secondary" title={state.on ? 'Apagar' : 'Encender'} onPress={() => void toggle()} disabled={!state.available} />
    </>
  );
}

function Metric({ title, color, value, detail }: { title: string; color: string; value?: string; detail?: string }) {
  const { colors } = useTheme();
  return (
    <Card accessible accessibilityLabel={`${title}: ${value ?? NO_DATA}${detail ? `, ${detail}` : ''}`}>
      <View style={styles.metricTitle}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Label size="note" muted>
          {title}
        </Label>
      </View>
      {value ? <Label size="big">{value}</Label> : <Label size="title" color={colors.text2}>{NO_DATA}</Label>}
      {detail && (
        <Label size="note" muted>
          {detail}
        </Label>
      )}
    </Card>
  );
}

function DayDetail({ day, empty }: { day: Day; empty: string }) {
  const { colors } = useTheme();
  const { hours, stored, night, pending } = day;
  if (stored.minutes === 0) return <Label muted>{empty}</Label>;

  const steps = hours.filter((h) => h.stepMinutes > 0);
  const heart = hours.filter((h) => h.heartRateMinutes > 0);
  const highest = Math.max(1, ...steps.map((h) => h.steps ?? 0));
  const all = Array.from({ length: Math.ceil((day.until - day.from) / HOUR) }, (_, i) => {
    const start = day.from + i * HOUR;
    return hours.find((h) => h.start === start) ?? { start, stepMinutes: 0, heartRateMinutes: 0 };
  });
  return (
    <>
      <Metric
        title="Pasos"
        color={colors.steps}
        {...(steps.length ? { value: sum(steps.map((h) => h.steps ?? 0)).toLocaleString('es-AR'), detail: `${plural(sum(steps.map((h) => h.stepMinutes)), 'minuto medido', 'minutos medidos')}` } : {})}
      />
      <Metric
        title="Frecuencia cardíaca"
        color={colors.heart}
        {...(heart.length
          ? {
              value: `${Math.min(...heart.map((h) => h.heartRateMin!))}–${Math.max(...heart.map((h) => h.heartRateMax!))}`,
              detail: `lpm, mínima y máxima · ${plural(sum(heart.map((h) => h.heartRateMinutes)), 'minuto medido', 'minutos medidos')}`,
            }
          : {})}
      />
      <Metric
        title="Sueño"
        color={colors.sleep}
        {...(night
          ? {
              value: duration(night.end_at - night.start_at),
              detail: `${time(night.start_at)} a ${time(night.end_at)} · puntaje ${night.sleep_score ?? NO_DATA}`,
            }
          : {})}
      />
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
        <Label style={styles.section}>Por hora</Label>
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
      </Card>
      <Label size="note" muted>
        Guardado en el teléfono: {plural(stored.minutes, 'minuto', 'minutos')}.
        {stored.last === null ? '' : ` Último dato: ${new Date(stored.last).toLocaleDateString('es-AR')} ${time(stored.last)}.`}
      </Label>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  date: { flex: 1, textAlign: 'center', fontWeight: '600' },
  arrow: { width: 48, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  alert: { fontWeight: '600' },
  metricTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 999 },
  section: { fontWeight: '600', marginBottom: 4 },
  hour: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26 },
  label: { width: 44, fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 18, justifyContent: 'center', borderRadius: 4 },
  bar: { height: 14, borderRadius: 4 },
  value: { width: 60, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
