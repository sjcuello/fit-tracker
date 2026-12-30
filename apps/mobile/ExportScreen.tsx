// Yo → Tus datos → Exportar datos (openspec/changes/app-export-ranges): a period of this phone's data as CSV files in a
// folder of the phone, to read them anywhere (or give them to an assistant), and the full JSON copy to share. Only the
// band's data: the simulated days stay out.

import { mifflinStJeor } from '@fit-tracker/algorithms';
import { errorText, exportCounts, exportLocal, periodExport, periodName, type ExportCounts, type ExportPeriod } from '@fit-tracker/storage';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useEffect, useState } from 'react';

import { GOAL_KINDS, storedGoalHistory } from './band';
import { DayPicker } from './DayPicker';
import { saveExport } from './exportFolder';
import { GOALS } from './Goals';
import { openLocalDatabase } from './localDatabase';
import { log } from './log';
import { DAY_KINDS, storedDevice } from './syncDay';
import { Action, Card, InlineError, Label, LinkRow, Screen, SectionHeader, Segmented, useNotice } from './ui';
import { storedProfile } from './weather';

const PERIODS = [
  { value: 'today', label: 'Hoy' },
  { value: 'week', label: '7 días' },
  { value: 'month', label: 'Este mes' },
  { value: 'range', label: 'Fechas' },
] as const;
type Period = (typeof PERIODS)[number]['value'];

/** Local midnight `shift` days from today's. */
const midnight = (shift: number) => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + shift).getTime();
};
const nextDay = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};

/** Every period ends with today; undefined when the chosen dates are the wrong way round. */
function periodOf(period: Period, from: number, to: number): ExportPeriod | undefined {
  const today = new Date();
  switch (period) {
    case 'today':
      return { from: midnight(0), until: midnight(1) };
    case 'week':
      return { from: midnight(-6), until: midnight(1) };
    case 'month':
      return { from: new Date(today.getFullYear(), today.getMonth(), 1).getTime(), until: midnight(1) };
    case 'range':
      return from > to ? undefined : { from, until: nextDay(to) };
  }
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString('es-AR')} ${n === 1 ? one : many}`;
/** "7 días · 3.192 minutos · 5 noches · 3 entrenamientos". */
const describe = (c: ExportCounts) =>
  [count(c.days, 'día', 'días'), count(c.minutes, 'minuto', 'minutos'), count(c.nights, 'noche', 'noches'), count(c.workouts, 'entrenamiento', 'entrenamientos')].join(' · ');

async function band() {
  const { database, source } = DAY_KINDS.band;
  const db = await openLocalDatabase(database);
  return { db, source, deviceId: (await storedDevice(db))?.id ?? '' };
}

export function ExportScreen({ onBack }: { onBack: () => void }) {
  const notify = useNotice();
  const [period, setPeriod] = useState<Period>('week');
  const [from, setFrom] = useState(midnight(-6));
  const [to, setTo] = useState(midnight(0));
  const [first, setFirst] = useState<number>();
  const [counts, setCounts] = useState<ExportCounts>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const chosen = periodOf(period, from, to);

  useEffect(() => {
    void band().then(({ db, deviceId }) =>
      db.all<{ first: number | null }>('SELECT min(bucket_start) AS first FROM minute_metrics WHERE device_id = ?', [deviceId]).then(([row]) => {
        if (row?.first != null) setFirst(row.first);
      }),
    );
  }, []);
  useEffect(() => {
    setCounts(undefined);
    if (!chosen) return;
    void band().then(({ db, source, deviceId }) => exportCounts(db, deviceId, source, chosen).then(setCounts));
  }, [chosen?.from, chosen?.until]);

  const save = async () => {
    if (!chosen) return;
    setBusy(true);
    setError(undefined);
    try {
      const { db, source, deviceId } = await band();
      const [profile, history] = await Promise.all([storedProfile(), storedGoalHistory()]);
      const age = profile?.birthYear ? new Date().getFullYear() - profile.birthYear : null;
      const basal = mifflinStJeor({ weightKg: profile?.weightKg ?? null, heightCm: profile?.heightCm ?? null, age, sex: profile?.sex ?? null });
      const goals = GOAL_KINDS.flatMap((kind) => (history[kind] ?? []).map((g) => ({ name: GOALS[kind].name, unit: GOALS[kind].unit, value: g.value, at: g.at })));
      const files = periodExport(db, deviceId, source, chosen, { now: Date.now(), goals, ...(basal === undefined ? {} : { basalKcalPerDay: basal }) });
      const where = await saveExport(periodName(chosen), files);
      if (!where) return;
      log(`Exportación por período: ${counts ? describe(counts) : 'sin conteo'}, ${files.length} archivos`);
      notify(`Guardado en ${where}`);
    } catch (failure) {
      log(`Exportación por período: ${errorText(failure)}`);
      setError(`No se pudo guardar. ${errorText(failure)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Exportar datos" back={{ label: 'Yo', onPress: onBack }}>
      <Card>
        <Label size="note" muted>
          Período
        </Label>
        <Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />
        {period === 'range' && (
          <>
            <Label size="note" muted>
              Desde
            </Label>
            <DayPicker selected={from} first={first} disabled={busy} onPick={(daysAgo) => setFrom(midnight(-daysAgo))} />
            <Label size="note" muted>
              Hasta
            </Label>
            <DayPicker selected={to} first={first} disabled={busy} onPick={(daysAgo) => setTo(midnight(-daysAgo))} />
          </>
        )}
        <Label>{!chosen ? '"Desde" tiene que ser antes de "Hasta"' : counts ? describe(counts) : 'Contando…'}</Label>
        <Action title={busy ? 'Guardando…' : 'Guardar en el teléfono'} onPress={() => void save()} disabled={busy || !chosen} />
        {error && <InlineError text={error} onRetry={() => void save()} />}
        <Label size="note" muted>
          Una carpeta con planillas CSV (resumen por día, minutos, noches, etapas del sueño, entrenamientos y objetivos) y un
          leeme.txt que explica cada columna. La primera vez elegís dónde: Android no deja usar Descargas directamente, así
          que creá una carpeta adentro, por ejemplo Descargas/fit-tracker. Los archivos quedan sin cifrar: cualquiera con
          acceso a esa carpeta puede leerlos.
        </Label>
      </Card>
      <SectionHeader title="Copia completa" />
      <Card>
        <FullCopyRow />
      </Card>
    </Screen>
  );
}

/** Everything the band left on this phone, as one JSON file the person shares where they want. */
function FullCopyRow() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const data = await exportLocal(await openLocalDatabase(DAY_KINDS.band.database));
      const today = new Date();
      // The local date: in Cordoba after 21:00 the UTC one is already tomorrow.
      const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const file = new File(Paths.cache, `fit-tracker-telefono-${date}.json`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(data));
      log(`Exportación: ${data.minuteMetrics.length} minutos, ${data.sleepSessions.length} noches y ${data.workouts.length} entrenamientos`);
      // The system's share sheet is the answer: no notice on top of it.
      await shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Exportar mis datos' });
    } catch (failure) {
      log(`Exportación: ${errorText(failure)}`);
      setError(`No se pudo exportar. ${errorText(failure)}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <LinkRow
        title={busy ? 'Exportando…' : 'Copia completa (JSON)'}
        detail="Toda la historia en un archivo, para compartir"
        onPress={() => void run()}
        disabled={busy}
      />
      {error && <InlineError text={error} onRetry={() => void run()} />}
    </>
  );
}
