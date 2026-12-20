// One day as it is stored on this phone: the readings of the band, or the ones the simulator invents.
// Each kind has its own database.

import { saveSimulation, simulate } from '@fit-tracker/simulator';
import { pendingSync, readHours, syncOwner, upsertDevice, type HourSummary, type PendingSync } from '@fit-tracker/storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Button, ScrollView, StyleSheet, Text, View } from 'react-native';

import { logout, storedSession, type Session } from './api';
import { INTERVAL_MINUTES, isAvailable, isOn, lastRun, setOn } from './background';
import type { BackgroundRun } from '@fit-tracker/storage';
import { readPairedBand } from './band';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { Login } from './Login';
import { DAY_KINDS, describeSync, plural, storedDevice, syncDay, type DayKind } from './syncDay';

const SEED = 1;
/** Simulated days. Yesterday too: the night that ends today starts there. */
const DAYS = 2;
const HOUR = 3_600_000;
const ADDRESS = 'simulator';
const NO_DATA = 'Sin datos';
const TEXTS = {
  band: {
    title: 'Mis datos',
    notice: '«Actualizar» lee la pulsera y, si entraste con tu cuenta, envía a la API de tu Mac. Nada se envía a otro lado.',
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

const time = (at: number) => {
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

export function DayScreen({ kind, onClose }: { kind: DayKind; onClose: () => void }) {
  const texts = TEXTS[kind];
  const [daysAgo, setDaysAgo] = useState(0);
  const [day, setDay] = useState<Day>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<string>();
  const [session, setSession] = useState<Session>();
  const [entering, setEntering] = useState(false);

  const show = async (shown: number, before?: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      await before?.();
      setDay(await load(kind, shown));
      setDaysAgo(shown);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
      // What was saved before the failure is still worth showing.
      await load(kind, shown).then(setDay, () => undefined);
    }
    try {
      // An expired session is forgotten while sending.
      setSession(await storedSession());
    } catch {
      setSession(undefined);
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
    return describeSync(await syncDay(kind, session));
  };

  const update = async () => {
    const reading = await readPairedBand();
    const read =
      `Lectura: ${plural(reading.saved, 'minuto nuevo o corregido', 'minutos nuevos o corregidos')} desde el ` +
      `${new Date(reading.from * 1000).toLocaleDateString('es-AR')} ${time(reading.from * 1000)}` +
      (reading.malformed ? `, ${plural(reading.malformed, 'ilegible', 'ilegibles')}` : '') +
      (reading.sleepError ? `. Sueño sin leer (${reading.sleepError})` : `. Noches: ${reading.nights.length}`);
    // Shown before sending: without a connection the reading is safe in the phone anyway.
    setResult(read);
    if (session) setResult(`${read}\n${await send(session)}`);
  };

  useEffect(() => {
    void show(0);
  }, []);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (entering) setEntering(false);
      else onClose();
      return true;
    });
    return () => back.remove();
  }, [entering, onClose]);

  if (entering)
    return (
      <Login
        onDone={(opened) => {
          if (opened) setSession(opened);
          setError(undefined);
          setEntering(false);
        }}
      />
    );

  // Logging in does not send anything: the button says there is something left to send.
  const unsent = day ? day.pending.minutes + day.pending.nights - day.pending.rejected : 0;
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{texts.title}</Text>
      <Text style={kind === 'simulated' ? styles.warning : styles.note}>{texts.notice}</Text>
      <View style={styles.row}>
        <Button title="Volver" onPress={onClose} />
        <Button title={unsent ? `Enviar (${unsent})` : 'Enviar'} onPress={() => session && void show(daysAgo, async () => setResult(await send(session)))} disabled={busy || !session} />
        {kind === 'band' && <Button title="Actualizar" onPress={() => void show(daysAgo, update)} disabled={busy} />}
        {kind === 'simulated' && <Button title="Generar hasta ahora" onPress={() => void show(daysAgo, generate)} disabled={busy} />}
      </View>
      <View style={styles.row}>
        <Text style={styles.date}>{session ? `Cuenta: ${session.name}` : 'Para enviar, entrá con una cuenta.'}</Text>
        {session ? (
          <Button title="Cerrar sesión" onPress={() => void show(daysAgo, () => logout(session))} disabled={busy} />
        ) : (
          <Button title="Entrar" onPress={() => setEntering(true)} disabled={busy} />
        )}
      </View>
      <View style={styles.row}>
        <Button title="Día anterior" onPress={() => void show(daysAgo + 1)} disabled={busy || !day?.stored.first || day.stored.first >= day.from} />
        <Text style={styles.date}>{day ? new Date(day.from).toLocaleDateString('es-AR') : ''}</Text>
        <Button title="Día siguiente" onPress={() => void show(daysAgo - 1)} disabled={busy || daysAgo === 0} />
      </View>
      {kind === 'band' && <BackgroundControl />}
      {busy && <ActivityIndicator accessibilityLabel="Trabajando" color="#2370cd" />}
      {result && <Text>{result}</Text>}
      {error && <Text style={styles.error}>Error: {error}</Text>}
      {day && <DayDetail day={day} empty={texts.empty} />}
      <StatusBar style="auto" />
    </View>
  );
}

/** The periodic task: off by default, with what its last run did. */
function BackgroundControl() {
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
    const sub = AppState.addEventListener('change', s => s === 'active' && void refresh());
    return () => sub.remove();
  }, []);
  if (error) return <Text style={styles.error}>Segundo plano: {error}</Text>;
  if (!state) return null;
  const toggle = () => setOn(!state.on).then(refresh, (failure: unknown) => setError(String(failure)));
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.date}>
          {!state.available
            ? 'Segundo plano: Android no lo permite para esta app'
            : state.on
              ? `Segundo plano: cada ${INTERVAL_MINUTES} min o más, con red`
              : 'Segundo plano: apagado'}
        </Text>
        <Button title={state.on ? 'Apagar' : 'Encender'} onPress={() => void toggle()} disabled={!state.available} />
      </View>
      {state.last && (
        <Text style={state.last.ok ? styles.note : styles.error}>
          Última corrida: {new Date(state.last.at).toLocaleDateString('es-AR')} {time(state.last.at)}. {state.last.detail}
        </Text>
      )}
    </View>
  );
}

function DayDetail({ day, empty }: { day: Day; empty: string }) {
  const { hours, stored, night, pending } = day;
  if (stored.minutes === 0) return <Text>{empty}</Text>;

  const steps = hours.filter((h) => h.stepMinutes > 0);
  const heart = hours.filter((h) => h.heartRateMinutes > 0);
  const highest = Math.max(1, ...steps.map((h) => h.steps ?? 0));
  const all = Array.from({ length: Math.ceil((day.until - day.from) / HOUR) }, (_, i) => {
    const start = day.from + i * HOUR;
    return hours.find((h) => h.start === start) ?? { start, stepMinutes: 0, heartRateMinutes: 0 };
  });
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.big}>{steps.length ? `${sum(steps.map((h) => h.steps ?? 0))} pasos` : `Pasos: ${NO_DATA}`}</Text>
      <Text>
        {heart.length
          ? `FC entre ${Math.min(...heart.map((h) => h.heartRateMin!))} y ${Math.max(...heart.map((h) => h.heartRateMax!))} lpm, ${sum(heart.map((h) => h.heartRateMinutes))} min medidos`
          : `FC: ${NO_DATA}`}
      </Text>
      <Text>
        {night
          ? `Noche: ${time(night.start_at)} a ${time(night.end_at)}, puntaje ${night.sleep_score ?? NO_DATA}`
          : `Noche: ${NO_DATA}`}
      </Text>
      <Text style={styles.note}>
        Guardado en el teléfono: {plural(stored.minutes, 'minuto', 'minutos')}. Sin enviar: {plural(pending.minutes, 'minuto', 'minutos')} y{' '}
        {plural(pending.nights, 'noche', 'noches')}.
        {stored.last === null ? '' : ` Último dato: ${new Date(stored.last).toLocaleDateString('es-AR')} ${time(stored.last)}.`}
      </Text>
      {pending.rejected > 0 && (
        <Text style={styles.error}>
          {plural(pending.rejected, 'dato no se pudo enviar', 'datos no se pudieron enviar')}: tienen un valor que la API no acepta. Siguen guardados en el teléfono.
        </Text>
      )}
      {stored.interrupted > 0 && (
        <Text style={styles.note}>Un envío se interrumpió sin respuesta: se puede reintentar a los 5 minutos.</Text>
      )}
      <Text style={styles.section}>Por hora</Text>
      {all.map((h) => (
        <View
          key={h.start}
          style={styles.hour}
          accessible
          accessibilityLabel={`${time(h.start)}: ${h.stepMinutes ? `${h.steps} pasos` : NO_DATA}${h.heartRateMinutes ? `, FC ${h.heartRateMin} a ${h.heartRateMax}` : ''}`}
        >
          <Text style={styles.label}>{time(h.start)}</Text>
          <View style={[styles.track, !h.stepMinutes && styles.missing]}>
            {h.stepMinutes ? <View style={[styles.bar, { width: `${((h.steps ?? 0) / highest) * 100}%` }]} /> : <Text style={styles.note}>{NO_DATA}</Text>}
          </View>
          <Text style={styles.value}>{h.stepMinutes ? h.steps : '—'}</Text>
          <Text style={styles.value}>{h.heartRateMinutes ? `${h.heartRateMin}–${h.heartRateMax}` : '—'}</Text>
        </View>
      ))}
      <Text style={styles.note}>Columnas: hora, pasos y FC mínima–máxima en lpm.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, paddingTop: 56, gap: 8, backgroundColor: '#fff' },
  content: { gap: 6, paddingBottom: 48 },
  title: { fontSize: 20, fontWeight: '600' },
  big: { fontSize: 28, fontWeight: '600' },
  warning: { padding: 8, borderWidth: 1, borderLeftWidth: 4, borderColor: '#fbb315', borderRadius: 6 },
  error: { color: '#b42324' },
  note: { color: '#666', fontSize: 13 },
  section: { marginTop: 12, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  date: { alignSelf: 'center', fontWeight: '600' },
  hour: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  label: { width: 44, fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 18, justifyContent: 'center' },
  missing: { backgroundColor: '#efefef', paddingHorizontal: 6 },
  bar: { height: 14, backgroundColor: '#257de0', borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  value: { width: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
