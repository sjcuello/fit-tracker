// Settings → the weather on the band: on/off (it writes to the band), location, last send and Open-Meteo's credit.

import { errorText } from '@fit-tracker/storage';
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
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://open-meteo.com/')} hitSlop={8}>
        <Label size="note" color={colors.action}>
          Datos del clima: Open-Meteo.com
        </Label>
      </Pressable>
    </Card>
  );
}
