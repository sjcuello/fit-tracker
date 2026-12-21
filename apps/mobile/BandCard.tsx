// Settings → the paired band (master §11.5): battery, last reading, firmware, what it supports, read now, and how to
// let it go (change band-unpair). Unpairing is local plus a notice to the API: nothing is written to the band.

import { errorText } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import {
  bandDetails,
  pairedBand,
  readPairedBand,
  storedAutomatic,
  storedBattery,
  unpairBand,
  type BandAutomatic,
  type BandDetails,
  type BatteryReading,
} from './band';
import { useTheme } from './theme';
import { Action, Card, Label } from './ui';

const day = (at: number) => new Date(at).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' });
const when = (at: number) => new Date(at).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** `onPair` opens the pairing flow; `onConfigure` its configuration step, with the band already paired. */
export function BandCard({ onPair, onConfigure }: { onPair: () => void; onConfigure: () => void }) {
  const { colors } = useTheme();
  const [paired, setPaired] = useState<boolean>();
  const [details, setDetails] = useState<BandDetails>();
  const [battery, setBattery] = useState<BatteryReading>();
  const [automatic, setAutomatic] = useState<BandAutomatic>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = async () => {
    setPaired((await pairedBand()) !== undefined);
    setDetails(await bandDetails());
    setBattery(await storedBattery());
    setAutomatic(await storedAutomatic());
  };
  useEffect(() => void load(), []);

  const readNow = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await readPairedBand(true);
    } catch (failure) {
      setError(`No se pudo leer: ${errorText(failure)}`);
    } finally {
      await load();
      setBusy(false);
    }
  };

  const confirm = () =>
    Alert.alert(
      'Desvincular la pulsera',
      'La app deja de leer la pulsera, también en segundo plano. Lo que ya leyó queda en el teléfono y se sigue enviando.\n\n' +
        'Para volver a vincularla, con esta app o con otra, hay que resetear la pulsera desde su menú, y el reset borra lo que todavía no se leyó.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Desvincular', style: 'destructive', onPress: () => void unpairBand().then(load) },
      ],
    );

  if (paired === undefined) return null;
  const caps = details?.capabilities;
  return (
    <Card>
      <Label size="note" muted>
        Pulsera
      </Label>
      <Label>{paired ? 'Huawei Band 10 vinculada a este teléfono' : 'No hay una pulsera vinculada.'}</Label>
      {!paired && <Action title="Vincular la pulsera" onPress={onPair} />}
      {paired && (
        <>
          <Label size="note" muted>
            Batería: {battery ? `${battery.percent} %, el ${when(battery.at)}` : 'sin dato'}
          </Label>
          <Label size="note" muted>
            Última lectura: {details?.lastSeenAt ? when(details.lastSeenAt) : 'todavía no'}
          </Label>
          <Label size="note" muted>
            Firmware: {details?.firmware ?? 'sin dato (se lee en la próxima lectura)'}
          </Label>
          {caps && (
            <Label size="note" muted>
              Capacidades: {caps.services} servicios, {caps.commands} comandos
            </Label>
          )}
          <Label size="note" muted>
            Mediciones automáticas
          </Label>
          {/* What this app turned on and the band accepted: the band cannot be asked, so anything else is unknown, not off. */}
          <Label size="note">Frecuencia cardíaca: {automatic.heartRate ? `activada el ${day(automatic.heartRate.at)}` : 'sin registro en esta app'}</Label>
          <Label size="note">SpO2: {automatic.spo2 ? `activado el ${day(automatic.spo2.at)}` : 'sin registro en esta app'}</Label>
          <Label size="note">
            Estrés: {automatic.stress ? `calibrado el ${day(automatic.stress.at)} (puntaje ${automatic.stress.score})` : 'sin registro en esta app'}
          </Label>
          <Action kind="secondary" title="Cambiar" onPress={onConfigure} disabled={busy} />
          {error && (
            <Label size="note" color={colors.error}>
              {error}
            </Label>
          )}
          <Action kind="secondary" title={busy ? 'Leyendo…' : 'Leer ahora'} onPress={() => void readNow()} disabled={busy} />
          <Action kind="secondary" title="Desvincular la pulsera" onPress={confirm} disabled={busy} />
        </>
      )}
    </Card>
  );
}
