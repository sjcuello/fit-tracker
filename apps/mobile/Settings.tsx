// Pulsera and Yo tabs (changes settings-ui-redesign, tabs-goals-today): the band and its settings in one, the account,
// goals and your data in the other; groups of one-line rows that say their state and open their sub-screen. Every
// action answers the same way: its button says what it is doing, a success that does not show gets the brief notice, a
// failure stays in its own section with "Reintentar".

import { shortTime, type Theme } from '@fit-tracker/contracts';
import { errorText, exportLocal, UPLOAD_EVERY_MS, type BackgroundRun } from '@fit-tracker/storage';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';

import { logout, type Session } from './api';
import { INTERVAL_MINUTES, isAvailable, isOn, lastRun, setOn } from './background';
import { isHolding, permanentLinkOn, setPermanentLink, storedGoals } from './band';
import { automaticSummary, BandCard, useBand } from './BandCard';
import { openLocalDatabase } from './localDatabase';
import { log } from './log';
import { ProfileRow } from './Profile';
import { DAY_KINDS, nextUpload, time } from './syncDay';
import { useTheme } from './theme';
import { Action, Card, InlineError, Label, LinkRow, Screen, SectionHeader, Segmented, SwitchRow } from './ui';
import { lastWeatherPush, weatherEnabled } from './weather';
import { WeatherCard } from './WeatherCard';
import { alertState } from './weatherAlerts';

const THEMES: readonly { value: Theme; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

/** The sub-screens of Pulsera and Yo; Root routes them and Android's back returns to their tab. */
export type SettingsPage = 'link' | 'weather';
export type SettingsTarget = SettingsPage | 'goals' | 'band' | 'simulated' | 'diagnostic' | 'pair' | 'configure';

/** Pulsera tab: the band on top, then one-line rows that say their state and open their sub-screen, and the diagnostics. */
export function DeviceTab({ onOpen }: { onOpen: (screen: SettingsTarget) => void }) {
  const band = useBand();
  const [link, setLink] = useState<string>();
  const [weather, setWeather] = useState<string>();
  useEffect(() => {
    void Promise.all([permanentLinkOn(), isOn(), isAvailable()]).then(([permanent, background, available]) =>
      setLink(
        `${permanent ? 'Permanente' : 'Solo al leer'} · ${background && available ? `lee cada ${INTERVAL_MINUTES} min` : 'sin segundo plano'}`,
      ),
    );
    void Promise.all([weatherEnabled(), lastWeatherPush(), alertState()]).then(([on, push, alerts]) => {
      // An official alert in force is never hidden behind the row.
      const now = Date.now();
      const current = alerts?.alerts.filter((alert) => alert.expires > now).length ?? 0;
      setWeather(
        on
          ? `${push ? `Enviado ${shortTime(push.at)}` : 'Todavía no se envió'}${current ? ` · ${current} ${current === 1 ? 'alerta vigente' : 'alertas vigentes'}` : ''}`
          : 'Desactivado',
      );
    });
  }, []);

  return (
    <Screen title="Pulsera">
      <BandCard band={band} onPair={() => onOpen('pair')} />
      <SectionHeader title="Configuración" />
      <Card>
        <LinkRow title="Conexión y lectura" detail={link} onPress={() => onOpen('link')} />
        <LinkRow title="Clima en la pulsera" detail={weather} onPress={() => onOpen('weather')} />
        {band.paired && (
          <>
            <LinkRow title="Mediciones automáticas" detail={automaticSummary(band.automatic)} onPress={() => onOpen('configure')} />
            <LinkRow
              title="Detalles y desvincular"
              detail={`Firmware ${band.details?.firmware ?? 'sin dato'}`}
              onPress={() => onOpen('band')}
            />
          </>
        )}
      </Card>
      <SectionHeader title="Herramientas avanzadas" />
      <Card>
        <LinkRow title="Diagnóstico y registro" detail="Pruebas de la pulsera y registro en vivo" onPress={() => onOpen('diagnostic')} />
      </Card>
    </Screen>
  );
}

/** Yo tab: the account and profile, the goals, the theme, your data and the simulated days. */
export function MeTab({
  session,
  onSession,
  onLogin,
  onOpen,
}: {
  session?: Session;
  onSession: (session?: Session) => void;
  onLogin: () => void;
  onOpen: (screen: SettingsTarget) => void;
}) {
  const { theme, setTheme } = useTheme();
  const [goals, setGoals] = useState<string>();
  useEffect(() => {
    void storedGoals().then((g) => {
      const parts = [g.calories && `${g.calories.value} kcal`, g.exercise && `${g.exercise.value} min`, g.stand && `${g.stand.value} h de pie`].filter(Boolean);
      setGoals(parts.length ? parts.join(' · ') : 'Sin cargar');
    });
  }, []);
  return (
    <Screen title="Yo">
      <SectionHeader title="Cuenta" />
      <Card>
        <Label>{session ? session.name : 'Sin cuenta: lo leído queda en el teléfono'}</Label>
        {session && <ProfileRow session={session} />}
      </Card>
      <SectionHeader title="Actividad" />
      <Card>
        <LinkRow title="Objetivos" detail={goals} onPress={() => onOpen('goals')} />
      </Card>
      <SectionHeader title="Apariencia" />
      <Card>
        <Label size="note" muted>
          Tema (la web usa el mismo)
        </Label>
        <Segmented label="Tema" options={THEMES} value={theme} onChange={setTheme} />
      </Card>
      <SectionHeader title="Tus datos" />
      <Card>
        <ExportRow />
        <LinkRow title="Datos simulados" detail="Días inventados para probar la app" onPress={() => onOpen('simulated')} />
      </Card>
      {session ? <Leave session={session} onSession={onSession} /> : <Action title="Entrar" onPress={onLogin} />}
    </Screen>
  );
}

/** Pulsera → Conexión y lectura, or → Clima en la pulsera. */
export function SettingsPageScreen({ page, onBack }: { page: SettingsPage; onBack: () => void }) {
  return page === 'link' ? (
    <Screen title="Conexión y lectura" back={{ label: 'Pulsera', onPress: onBack }}>
      <Card>
        <PermanentLinkControl />
      </Card>
      <Card>
        <BackgroundControl />
      </Card>
    </Screen>
  ) : (
    <Screen title="Clima en la pulsera" back={{ label: 'Pulsera', onPress: onBack }}>
      <WeatherCard />
    </Screen>
  );
}

/** What the band left on this phone, as a JSON file the person shares where they want; the simulated data stays out. */
function ExportRow() {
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
        title={busy ? 'Exportando…' : 'Exportar datos del teléfono'}
        detail="Archivo JSON para guardar o compartir"
        onPress={() => void run()}
        disabled={busy}
      />
      {error && <InlineError text={error} onRetry={() => void run()} />}
    </>
  );
}

/** Closing the session asks first; what was read stays on the phone. */
function Leave({ session, onSession }: { session: Session; onSession: (session?: Session) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const leave = () => {
    setBusy(true);
    setError(undefined);
    logout(session)
      .then(
        () => {
          log('Sesión cerrada');
          onSession(undefined);
        },
        (failure: unknown) => {
          log(`Cerrar sesión: ${errorText(failure)}`);
          setError(`No se pudo cerrar la sesión: sigue abierta. ${errorText(failure)}`);
        },
      )
      .finally(() => setBusy(false));
  };
  const confirm = () =>
    Alert.alert('¿Cerrar la sesión?', 'Lo leído de la pulsera queda en el teléfono y se envía cuando vuelvas a entrar.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: leave },
    ]);
  return (
    <>
      <Action kind="secondary" title={busy ? 'Cerrando sesión…' : 'Cerrar sesión'} onPress={confirm} disabled={busy} />
      {error && <InlineError text={error} onRetry={leave} />}
    </>
  );
}

/** "hoy 14:30, bien" or "hoy 14:30, falló: <cause>"; the whole detail stays in the log (Diagnóstico). */
function runText(run: BackgroundRun): string {
  if (run.ok) return `${shortTime(run.at)}, bien`;
  const send = run.detail.indexOf('Envío: ');
  const cause = send >= 0 ? `no se pudo enviar (${run.detail.slice(send + 7)})` : run.detail.replace(/^Lectura: /, '');
  return `${shortTime(run.at)}, falló: ${cause}`;
}

/** The permanent link (ADR 0014): on by default; off goes back to a connection at each reading. */
function PermanentLinkControl() {
  const [on, setOnState] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    permanentLinkOn().then(setOnState, (failure: unknown) => setError(`No se pudo leer el estado. ${errorText(failure)}`));
  }, []);
  const toggle = (value: boolean) => {
    setBusy(true);
    setError(undefined);
    setPermanentLink(value)
      .then(() => setOnState(value), (failure: unknown) => setError(`No se pudo ${value ? 'encender' : 'apagar'}. ${errorText(failure)}`))
      .finally(() => setBusy(false));
  };
  if (on === undefined) return error ? <InlineError text={error} /> : null;
  return (
    <>
      <SwitchRow
        label="Conexión permanente con la pulsera"
        status={
          on
            ? `${isHolding() ? 'Encendida' : 'Se enciende al abrir la app'}. La pulsera queda conectada: maneja la música y avisa el ejercicio en curso.`
            : 'Apagada. La pulsera se conecta solo para cada lectura.'
        }
        value={on}
        onChange={toggle}
        disabled={busy}
      />
      {error && <InlineError text={error} onRetry={() => toggle(!on)} />}
    </>
  );
}

/** The periodic task: off by default, with what its last run did. */
function BackgroundControl() {
  const { colors } = useTheme();
  const [state, setState] = useState<{ on: boolean; available: boolean; last?: BackgroundRun; next?: number }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const refresh = () =>
    Promise.all([isOn(), isAvailable(), lastRun(), nextUpload('band')]).then(
      ([on, available, last, next]) => setState({ on, available, last, next }),
      (failure: unknown) => setError(`No se pudo leer el estado. ${errorText(failure)}`),
    );
  useEffect(() => {
    void refresh();
    // A run happens while the app is away: show it on return.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refresh());
    return () => sub.remove();
  }, []);
  const toggle = (on: boolean) => {
    setBusy(true);
    setError(undefined);
    setOn(on)
      .then(refresh, (failure: unknown) => setError(`No se pudo ${on ? 'encender' : 'apagar'}. ${errorText(failure)}`))
      .finally(() => setBusy(false));
  };
  if (error && !state) return <InlineError text={error} onRetry={() => void refresh()} />;
  if (!state) return null;
  return (
    <>
      <SwitchRow
        label="Lectura en segundo plano"
        status={
          !state.available
            ? 'Android no lo permite para esta app'
            : state.on
              ? `Cada ${INTERVAL_MINUTES} min · envía cada ${UPLOAD_EVERY_MS / 3_600_000} h, con red${state.next ? ` · próximo envío ${time(state.next)}` : ''}`
              : 'Apagada: solo se lee al abrir la app o al tocar «Actualizar» en Hoy'
        }
        value={state.on}
        onChange={toggle}
        disabled={!state.available || busy}
      />
      {!state.available && <LinkRow title="Abrir ajustes de la app" onPress={() => void Linking.openSettings()} />}
      {state.last && (
        <Label size="note" color={state.last.ok ? colors.text2 : colors.error}>
          Última: {runText(state.last)}
        </Label>
      )}
      {error && <InlineError text={error} onRetry={() => toggle(!state.on)} />}
    </>
  );
}
