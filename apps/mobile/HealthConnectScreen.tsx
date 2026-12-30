// Yo → Tus datos → Health Connect (change health-connect-workouts): off until the person turns it on and accepts where
// the data may go; then Health Connect's own permission screen, write only. The same text is the privacy policy Health
// Connect opens from its permission screen.

import { dayAndHour } from '@fit-tracker/contracts';
import { errorText } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';

import { pairedBand } from './band';
import { exportHealth, HEALTH_TYPES, healthEnabled, lastHealthRun, removeFromHealth, setHealthEnabled, type HealthRun } from './healthExport';
import { log } from './log';
import { HealthConnect, type HealthType } from './modules/health-connect';
import { Action, Card, InlineError, Label, Screen, SwitchRow } from './ui';

/** Health Connect's home; its per-app permission screen is closed to other apps. */
const SETTINGS_ACTION =
  Number(Platform.Version) >= 34 ? 'android.health.connect.action.HEALTH_HOME_SETTINGS' : 'androidx.health.ACTION_HEALTH_CONNECT_SETTINGS';
const NAMES: Record<HealthType, string> = {
  exercise: 'ejercicio',
  heart_rate: 'frecuencia cardíaca',
  oxygen_saturation: 'oxígeno en sangre',
  sleep: 'sueño',
  steps: 'pasos',
  active_calories: 'calorías activas',
  distance: 'distancia',
};

export const POLICY = [
  'Con esto encendido, la app copia a Health Connect, en este teléfono, lo que midió tu pulsera: tus entrenamientos, y de todo el día los pasos, las calorías activas, la distancia, la frecuencia cardíaca y el oxígeno en sangre, y tu sueño con sus etapas.',
  'Las apps que autorices en Health Connect (por ejemplo Google Health o Strava), y el backup de Health Connect si lo activaste, pueden copiar esos datos a sus nubes, fuera del control de esta app.',
  'Apagarlo no borra lo ya copiado. "Quitar de Health Connect" borra solo lo que escribió esta app, no las copias que otras apps ya hayan tomado.',
  'La app solo escribe: no lee nada de Health Connect.',
];

const listed = (types: readonly HealthType[]) => types.map((t) => NAMES[t]).join(', ');
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('es-AR')} ${n === 1 ? one : many}`;

function runText(run: HealthRun | null | undefined): string {
  if (!run) return 'Todavía sin enviar';
  const parts = [dayAndHour(run.at), plural(run.written, 'registro', 'registros')];
  if (run.rejected) parts.push(plural(run.rejected, 'rechazado', 'rechazados'));
  return parts.join(' · ');
}

export function HealthConnectScreen({ onBack }: { onBack: () => void }) {
  const availability = HealthConnect.availability();
  const [on, setOn] = useState(false);
  const [granted, setGranted] = useState<HealthType[]>();
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ text: string; retry: () => void }>();
  const [run, setRun] = useState<HealthRun | null>();
  // Android stops showing the permission screen after a denial; then only Health Connect's settings can grant it.
  const [refused, setRefused] = useState(false);
  const missing = HEALTH_TYPES.filter((t) => granted && !granted.includes(t));

  useEffect(() => {
    void healthEnabled().then(setOn);
    void lastHealthRun().then(setRun);
    if (availability !== 'available') return;
    const refresh = () => void HealthConnect.grantedTypes().then(setGranted, () => setGranted([]));
    refresh();
    // Permissions also change in Health Connect's own settings.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, []);

  const ask = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const now = await HealthConnect.requestTypes([...HEALTH_TYPES]);
      log(`Health Connect: permisos ${now.length ? now.join(', ') : 'ninguno'}`);
      setGranted(now);
      setRefused(HEALTH_TYPES.some((t) => !now.includes(t)));
      return now;
    } catch (failure) {
      log(`Health Connect: permisos (${errorText(failure)})`, { error: true });
      setError({ text: 'No se pudieron pedir los permisos.', retry: () => void ask() });
      return [];
    } finally {
      setBusy(false);
    }
  };

  /** Sends what is already on the phone, without waiting for the next band reading. */
  const send = async () => {
    const band = await pairedBand();
    if (!band) return;
    setSending(true);
    // Undefined while another run is going: keep showing the last one.
    setRun((await exportHealth(band.id)) ?? (await lastHealthRun()));
    setSending(false);
  };

  /** A type granted now sends its history right away. */
  const askAndSend = async () => {
    if ((await ask()).length) await send();
  };

  const turnOn = async () => {
    const now = await ask();
    // Nothing granted: it stays off.
    if (!now.length) return;
    await setHealthEnabled(true);
    setOn(true);
    await send();
  };
  const change = (next: boolean) => {
    if (!next) {
      void setHealthEnabled(false).then(() => setOn(false));
      return;
    }
    Alert.alert('¿Enviar a Health Connect?', POLICY.slice(0, 3).join('\n\n'), [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Activar', onPress: () => void turnOn() },
    ]);
  };

  const remove = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await removeFromHealth();
      setOn(false);
      setRun(null);
    } catch (failure) {
      log(`Health Connect: no se pudo quitar (${errorText(failure)})`, { error: true });
      setError({ text: 'No se pudo quitar lo escrito en Health Connect.', retry: () => void remove() });
    } finally {
      setBusy(false);
    }
  };
  const confirmRemove = () =>
    Alert.alert(
      '¿Quitar de Health Connect?',
      'Se borra de Health Connect todo lo que escribió esta app y la copia queda apagada. Las copias que otras apps ya tomaron no se borran. Lo guardado en el teléfono y en el servidor no cambia.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Quitar', style: 'destructive', onPress: () => void remove() },
      ],
    );

  const status =
    availability === 'unavailable'
      ? 'Health Connect no está disponible en este teléfono'
      : availability === 'update_required'
        ? 'Health Connect necesita actualizarse'
        : !on
          ? 'Apagado'
          : sending
            ? 'Enviando…'
            : runText(run);

  return (
    <Screen title="Health Connect" back={{ label: 'Yo', onPress: onBack }}>
      <Card>
        <SwitchRow
          label="Enviar a Health Connect"
          status={status}
          value={on}
          onChange={change}
          disabled={busy || sending || availability !== 'available'}
        />
        {availability === 'update_required' && (
          <Action
            kind="secondary"
            title="Actualizar Health Connect"
            onPress={() => void Linking.openURL('market://details?id=com.google.android.apps.healthdata')}
          />
        )}
        {on && !sending && run?.failed && (
          <InlineError text="Falló: no se pudo escribir en Health Connect. Sigue en la próxima lectura." onRetry={() => void send()} />
        )}
        {on && !sending && !!run?.remaining && (
          <Label size="note" muted>
            Enviando historial: {plural(run.remaining, 'registro falta', 'registros faltan')}, sigue en la próxima lectura.
          </Label>
        )}
        {on && missing.length > 0 && (
          <>
            <Label>Sin permiso: {listed(missing)}</Label>
            {refused ? (
              <>
                <Label size="note" muted>
                  Android ya no vuelve a preguntar. En Health Connect, entrá a Permisos de apps → Fit Tracker.
                </Label>
                <Action kind="secondary" title="Abrir Health Connect" onPress={() => void Linking.sendIntent(SETTINGS_ACTION)} />
              </>
            ) : (
              <Action kind="secondary" title={busy ? 'Pidiendo…' : 'Pedir permisos'} onPress={() => void askAndSend()} disabled={busy} />
            )}
          </>
        )}
        {error && <InlineError text={error.text} onRetry={error.retry} />}
      </Card>
      <Card>
        {POLICY.map((line) => (
          <Label key={line} size="note" muted>
            {line}
          </Label>
        ))}
      </Card>
      {availability === 'available' && (
        <Card>
          <Action kind="secondary" title="Quitar de Health Connect" onPress={confirmRemove} disabled={busy || sending} />
        </Card>
      )}
    </Screen>
  );
}
