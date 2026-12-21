// Settings → the weather on the band: on/off (it writes to the band), location, last send and Open-Meteo's credit;
// with it on, the official alerts for the same location (SMN or INMET) and their notifications.

import { errorText, type AlertSource } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable } from 'react-native';

import { useTheme } from './theme';
import { Action, Card, Label } from './ui';
import {
  lastWeatherPush,
  refreshLocation,
  setWeatherEnabled,
  storedLocation,
  weatherEnabled,
  type StoredLocation,
  type WeatherPush,
} from './weather';
import { alertState, alertSummary, allowAlertNotifications, checkAlerts, type AlertState } from './weatherAlerts';

const time = (at: number) => new Date(at).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function WeatherCard() {
  const { colors } = useTheme();
  const [on, setOn] = useState(false);
  const [location, setLocation] = useState<StoredLocation>();
  const [push, setPush] = useState<WeatherPush>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = async () => {
    setOn(await weatherEnabled());
    setLocation(await storedLocation());
    setPush(await lastWeatherPush());
  };
  useEffect(() => void load(), []);

  const locate = async () => {
    setBusy(true);
    setError(undefined);
    try {
      if (!(await refreshLocation(true))) setError('Sin permiso de ubicación: el clima no se puede consultar.');
      await load();
    } catch (failure) {
      setError(`No se pudo obtener la ubicación: ${errorText(failure)}`);
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => {
    if (on) return void setWeatherEnabled(false).then(load);
    Alert.alert(
      'Clima en la pulsera',
      'Cada 30 min, al leer la pulsera, la app pide el pronóstico a Open-Meteo con tu ubicación aproximada (unos 1 km) y lo escribe en la pulsera. La ubicación no va a nuestro servidor.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Activar',
          onPress: () =>
            void (async () => {
              await setWeatherEnabled(true);
              if (!(await storedLocation())) await locate();
              await load();
            })(),
        },
      ],
    );
  };

  return (
    <Card>
      <Label size="note" muted>
        Clima en la pulsera
      </Label>
      <Label>{on ? 'Activado: se envía cada 30 min al leer la pulsera' : 'Desactivado'}</Label>
      {/* No coordinates on screen: screenshots get shared. */}
      <Label size="note" muted>
        Ubicación: {location ? `actualizada el ${time(location.at)}` : 'sin ubicación'}
      </Label>
      <Label size="note" muted>
        Último envío: {push ? time(push.at) : 'todavía no'}
      </Label>
      {error && (
        <Label size="note" color={colors.error}>
          {error}
        </Label>
      )}
      <Action kind={on ? 'secondary' : 'primary'} title={on ? 'Desactivar' : 'Activar'} onPress={toggle} disabled={busy} />
      <Action kind="secondary" title="Actualizar ubicación" onPress={() => void locate()} disabled={busy} />
      {on && <Alerts />}
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://open-meteo.com/')} hitSlop={8}>
        <Label size="note" color={colors.action}>
          Datos del clima: Open-Meteo.com
        </Label>
      </Pressable>
    </Card>
  );
}

const CREDITS: Record<AlertSource, [string, string]> = {
  SMN: ['Alertas: Servicio Meteorológico Nacional (CC BY 4.0)', 'https://www.smn.gob.ar/alertas'],
  INMET: ['Alertas: Instituto Nacional de Meteorologia (INMET)', 'https://avisos.inmet.gov.br/'],
};

function alertsStatus(state: AlertState | undefined): string {
  if (!state) return 'Todavía no se consultaron.';
  const sources = Object.keys(state.sources) as AlertSource[];
  if (sources.length === 0) return 'Sin fuente de alertas para esta ubicación.';
  const down = sources.filter((source) => !state.sources[source]);
  // Never "no alerts" when a service could not be asked.
  if (down.length) return `Alertas no disponibles (${down.join(', ')}).`;
  return state.alerts.length ? '' : 'Sin alertas vigentes.';
}

function Alerts() {
  const { colors } = useTheme();
  const [state, setState] = useState<AlertState>();
  const [allowed, setAllowed] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setState(await alertState());
    setAllowed(await allowAlertNotifications(false));
  };
  useEffect(() => void load(), []);

  const run = (task: () => Promise<unknown>) => async () => {
    setBusy(true);
    try {
      await task();
      await load();
    } finally {
      setBusy(false);
    }
  };
  const now = Date.now();
  const current = state?.alerts.filter((alert) => alert.expires > now) ?? [];
  const status = alertsStatus(state);

  return (
    <>
      <Label size="note" muted>
        Alertas oficiales{state ? `, consultadas el ${time(state.checkedAt)}` : ''}
      </Label>
      {current.map((alert) => (
        <Label key={alert.id} size="note" color={colors.error}>
          {alert.headline}. {alertSummary(alert)}
        </Label>
      ))}
      {status !== '' && <Label size="note">{status}</Label>}
      {!allowed && (
        <Action kind="primary" title="Permitir notificaciones de alertas" onPress={() => void run(() => allowAlertNotifications(true))()} disabled={busy} />
      )}
      <Action kind="secondary" title={busy ? 'Buscando…' : 'Buscar alertas ahora'} onPress={() => void run(() => checkAlerts(true))()} disabled={busy} />
      {(Object.keys(state?.sources ?? {}) as AlertSource[]).map((source) => (
        <Pressable key={source} accessibilityRole="link" onPress={() => void Linking.openURL(CREDITS[source][1])} hitSlop={8}>
          <Label size="note" color={colors.action}>
            {CREDITS[source][0]}
          </Label>
        </Pressable>
      ))}
    </>
  );
}
