// Today and yesterday as the simulator invents them, read back from the local database. It never
// touches the database of the band.

import { saveSimulation, simulate } from '@fit-tracker/simulator';
import { readHours, SIMULATOR_SOURCE, upsertDevice, type HourSummary } from '@fit-tracker/storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Button, ScrollView, StyleSheet, Text, View } from 'react-native';

import { logout, storedSession, type Session } from './api';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { Login } from './Login';
import { syncSimulated } from './syncSimulated';

const SEED = 1;
/** Yesterday too: the night that ends today starts there. */
const DAYS = 2;
const HOUR = 3_600_000;
const ADDRESS = 'simulator';
const NO_DATA = 'Sin datos';

interface Day {
  from: number;
  /** End of the day, or now: later hours have not happened, they are not missing. */
  until: number;
  hours: HourSummary[];
  stored: { minutes: number; pending: number; last: number | null; interrupted: number };
  night?: { start_at: number; end_at: number; sleep_score: number | null };
}

async function load(daysAgo: number): Promise<Day> {
  const db = await openLocalDatabase('simulator.db');
  const deviceId = await localDeviceId(db, ADDRESS);
  const now = new Date();
  const midnight = (shift: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo + shift).getTime();
  const from = midnight(0);
  const until = Math.min(midnight(1), now.getTime());
  const [stored] = await db.all<Day['stored']>(
    `SELECT count(*) AS minutes, count(*) FILTER (WHERE synced_revision IS NOT revision) AS pending,
       max(bucket_start) AS last,
       (SELECT count(*) FROM outbox_batches WHERE status = 'in_flight') AS interrupted
     FROM minute_metrics WHERE device_id = ?`,
    [deviceId],
  );
  const [night] = await db.all<NonNullable<Day['night']>>(
    'SELECT start_at, end_at, sleep_score FROM sleep_sessions WHERE device_id = ? AND end_at >= ? AND end_at < ? ORDER BY end_at DESC LIMIT 1',
    [deviceId, from, until],
  );
  return { from, until, hours: await readHours(db, deviceId, SIMULATOR_SOURCE, from, until), stored, night };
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

export function SimulatedDay({ onClose }: { onClose: () => void }) {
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
      setDay(await load(shown));
      setDaysAgo(shown);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
      // What was saved before the failure is still worth showing.
      await load(shown).then(setDay, () => undefined);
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

  const send = async () => {
    if (!session) return;
    const r = await syncSimulated(ADDRESS, session);
    const parts = [
      [r.acked, 'lotes confirmados'],
      [r.retryLater, 'para reintentar'],
      [r.blocked, 'bloqueados'],
      [r.deadLetter, 'rechazados'],
    ].filter(([count]) => count);
    setResult(parts.length ? parts.map((p) => p.join(' ')).join(', ') : 'No había nada para enviar');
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

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Datos simulados</Text>
      <Text style={styles.warning}>⚠ Son inventados, no son mediciones de nadie. Se envían solo si lo pedís, y solo a la API de tu Mac.</Text>
      <View style={styles.row}>
        <Button title="Volver" onPress={onClose} />
        <Button title="Enviar" onPress={() => void show(daysAgo, send)} disabled={busy || !session} />
        <Button title="Generar hasta ahora" onPress={() => void show(daysAgo, generate)} disabled={busy} />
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
        <Button title="Día anterior" onPress={() => void show(daysAgo + 1)} disabled={busy || daysAgo >= DAYS - 1} />
        <Text style={styles.date}>{day ? new Date(day.from).toLocaleDateString('es-AR') : ''}</Text>
        <Button title="Día siguiente" onPress={() => void show(daysAgo - 1)} disabled={busy || daysAgo === 0} />
      </View>
      {busy && <ActivityIndicator accessibilityLabel="Trabajando" color="#2370cd" />}
      {result && <Text>Envío: {result}</Text>}
      {error && <Text style={styles.error}>Error: {error}</Text>}
      {day && <DayDetail day={day} />}
      <StatusBar style="auto" />
    </View>
  );
}

function DayDetail({ day }: { day: Day }) {
  const { hours, stored, night } = day;
  if (stored.minutes === 0) return <Text>Todavía no hay datos simulados en este teléfono.</Text>;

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
        Guardado en el teléfono: {stored.minutes} minutos, {stored.pending} sin enviar.
        {stored.last === null ? '' : ` Último dato: ${time(stored.last)}.`}
      </Text>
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
