// Settings → the weather on the band (settings-redesign): a switch that asks first (it writes to the band and uses the
// location), the last send and the location on one line, and with it on the official alerts for the same location
// (SMN or INMET), their notifications and the sources' credits.

import { shortTime } from '@fit-tracker/contracts';
import { errorText, type AlertSource } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';

import { log } from './log';
import { useTheme } from './theme';
import { Action, Card, Disclosure, InlineError, Label, LinkRow, SwitchRow, useNotice } from './ui';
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

export function WeatherCard() {
  const notify = useNotice();
  const [on, setOn] = useState(false);
  const [location, setLocation] = useState<StoredLocation>();
  const [push, setPush] = useState<WeatherPush>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; retry?: () => void }>();

  const load = async () => {
    setOn(await weatherEnabled());
    setLocation(await storedLocation());
    setPush(await lastWeatherPush());
  };
  useEffect(() => void load(), []);

  /** True when there is a location now. */
  const locate = async (): Promise<boolean> => {
    setBusy(true);
    setError(undefined);
    try {
      if (!(await refreshLocation(true))) {
        setError({ text: 'Sin permiso de ubicación: el clima no se puede consultar.', retry: () => void locate() });
        return false;
      }
      return true;
    } catch (failure) {
      log(`Ubicación: ${errorText(failure)}`);
      setError({ text: `No se pudo obtener la ubicación. ${errorText(failure)}`, retry: () => void locate() });
      return false;
    } finally {
      await load();
      setBusy(false);
    }
  };

  const change = (next: boolean) => {
    setError(undefined);
    // Off is undone with one tap: no question.
    if (!next)
      return void setWeatherEnabled(false).then(load, (failure: unknown) =>
        setError({ text: `No se pudo desactivar. ${errorText(failure)}`, retry: () => change(false) }),
      );
    // The switch stays off until the person says yes: `on` only changes on load().
    Alert.alert(
      '¿Activar el clima en la pulsera?',
      'Cada 30 min, al leer la pulsera, la app pide el pronóstico a Open-Meteo con tu ubicación aproximada (unos 1 km) y lo escribe en la pulsera. La ubicación no va a nuestro servidor.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Activar',
          onPress: () =>
            void (async () => {
              try {
                await setWeatherEnabled(true);
                if (!(await storedLocation())) await locate();
                await load();
              } catch (failure) {
                setError({ text: `No se pudo activar. ${errorText(failure)}`, retry: () => change(true) });
              }
            })(),
        },
      ],
    );
  };

  // No coordinates on screen: screenshots get shared.
  const status = on
    ? `${push ? `Enviado ${shortTime(push.at)}` : 'Todavía no se envió'} · ubicación ${location ? shortTime(location.at) : 'sin dato'}`
    : 'Desactivado';
  return (
    <Card>
      <SwitchRow label="Clima en la pulsera" status={status} value={on} onChange={change} disabled={busy} />
      {on && (
        <LinkRow
          title={busy ? 'Actualizando ubicación…' : 'Actualizar ubicación'}
          onPress={() => void locate().then((ok) => ok && notify('Ubicación actualizada'))}
          disabled={busy}
        />
      )}
      {error && <InlineError text={error.text} onRetry={error.retry} />}
      {on && <Alerts />}
      <LinkRow title="Datos del clima: Open-Meteo.com" role="link" onPress={() => void Linking.openURL('https://open-meteo.com/')} />
    </Card>
  );
}

const CREDITS: Record<AlertSource, [string, string]> = {
  SMN: ['Alertas: Servicio Meteorológico Nacional (CC BY 4.0)', 'https://www.smn.gob.ar/alertas'],
  INMET: ['Alertas: Instituto Nacional de Meteorologia (INMET)', 'https://avisos.inmet.gov.br/'],
};

function alertsStatus(state: AlertState | undefined): string {
  if (!state) return 'Todavía no se consultaron';
  const sources = Object.keys(state.sources) as AlertSource[];
  if (sources.length === 0) return 'Sin fuente de alertas para esta ubicación';
  const down = sources.filter((source) => !state.sources[source]);
  // Never "no alerts" when a service could not be asked.
  if (down.length) return `No disponibles (${down.join(', ')}) · consultadas ${shortTime(state.checkedAt)}`;
  return `${state.alerts.length ? 'Hay alertas vigentes' : 'Sin alertas vigentes'} · consultadas ${shortTime(state.checkedAt)}`;
}

function Alerts() {
  const { colors } = useTheme();
  const notify = useNotice();
  const [state, setState] = useState<AlertState>();
  const [allowed, setAllowed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; retry: () => void }>();

  const load = async () => {
    setState(await alertState());
    setAllowed(await allowAlertNotifications(false));
  };
  useEffect(() => void load(), []);

  const search = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await checkAlerts(true);
      await load();
      notify('Alertas consultadas');
    } catch (failure) {
      log(`Alertas: ${errorText(failure)}`);
      setError({ text: `No se pudieron consultar las alertas. ${errorText(failure)}`, retry: () => void search() });
    } finally {
      setBusy(false);
    }
  };
  const allow = async () => {
    setError(undefined);
    try {
      await allowAlertNotifications(true);
      await load();
    } catch (failure) {
      setError({ text: `No se pudieron permitir los avisos. ${errorText(failure)}`, retry: () => void allow() });
    }
  };
  const now = Date.now();
  const current = state?.alerts.filter((alert) => alert.expires > now) ?? [];

  return (
    <>
      {/* Official alerts in force are never folded away. */}
      {current.map((alert) => (
        <Label key={alert.id} size="note" color={colors.error}>
          {alert.headline}. {alertSummary(alert)}
        </Label>
      ))}
      {!allowed && <Action title="Permitir avisos de alertas" onPress={() => void allow()} />}
      {error && <InlineError text={error.text} onRetry={error.retry} />}
      <Disclosure title="Alertas oficiales" summary={alertsStatus(state)}>
        <LinkRow title={busy ? 'Buscando…' : 'Buscar alertas ahora'} onPress={() => void search()} disabled={busy} />
        {(Object.keys(state?.sources ?? {}) as AlertSource[]).map((source) => (
          <LinkRow key={source} title={CREDITS[source][0]} role="link" onPress={() => void Linking.openURL(CREDITS[source][1])} />
        ))}
      </Disclosure>
    </>
  );
}
