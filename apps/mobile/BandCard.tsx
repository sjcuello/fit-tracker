// Settings → the paired band (master §11.5, settings-redesign): battery and when it was read on one line, "Leer ahora",
// and the details folded: firmware, automatic measurements and how to let it go (change band-unpair). Unpairing is
// local plus a notice to the API: nothing is written to the band. Services and commands live in Diagnóstico.

import { shortTime } from '@fit-tracker/contracts';
import { readableError } from '@fit-tracker/storage';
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
import { log } from './log';
import { Action, Card, Disclosure, InlineError, Label, LinkRow, useNotice } from './ui';

const day = (at: number) => new Date(at).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' });
const NOT_HERE = 'no activada desde esta app';

/** `onPair` opens the pairing flow; `onConfigure` its configuration step, with the band already paired. */
export function BandCard({ onPair, onConfigure }: { onPair: () => void; onConfigure: () => void }) {
  const notify = useNotice();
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
      notify('Pulsera leída');
    } catch (failure) {
      setError(`No se pudo leer la pulsera. ${readableError(failure)}`);
    } finally {
      await load();
      setBusy(false);
    }
  };

  const unpair = () =>
    unpairBand().then(
      async () => {
        notify('Pulsera desvinculada');
        await load();
      },
      (failure: unknown) => {
        log(`Desvincular: ${readableError(failure)}`);
        setError(`No se pudo desvincular. ${readableError(failure)}`);
      },
    );
  const confirm = () =>
    Alert.alert(
      '¿Desvincular la pulsera?',
      'La app deja de leerla, también en segundo plano; lo ya leído queda en el teléfono. Para volver a vincularla hay que resetearla desde su menú, y el reset borra lo que todavía no se leyó.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Desvincular', style: 'destructive', onPress: () => void unpair() },
      ],
    );

  if (paired === undefined) return null;
  if (!paired)
    return (
      <Card>
        <Label>No hay una pulsera vinculada.</Label>
        <Action title="Vincular la pulsera" onPress={onPair} />
      </Card>
    );
  const summary = `Batería ${battery ? `${battery.percent} %` : 'sin dato'} · ${details?.lastSeenAt ? `leída ${shortTime(details.lastSeenAt)}` : 'todavía sin leer'}`;
  // What this app turned on and the band accepted: the band cannot be asked, so anything else is unknown, not off.
  const measurements = [
    `FC: ${automatic.heartRate ? `activada el ${day(automatic.heartRate.at)}` : NOT_HERE}`,
    `SpO2: ${automatic.spo2 ? `activado el ${day(automatic.spo2.at)}` : NOT_HERE}`,
    `Estrés: ${automatic.stress ? `calibrado el ${day(automatic.stress.at)} (puntaje ${automatic.stress.score})` : NOT_HERE}`,
  ].join(' · ');
  return (
    <Card>
      <Label>Huawei Band 10</Label>
      <Label size="note" muted>
        {summary}
      </Label>
      <Action title={busy ? 'Leyendo…' : 'Leer ahora'} onPress={() => void readNow()} disabled={busy} />
      {error && <InlineError text={error} onRetry={() => void readNow()} />}
      <Disclosure title="Detalles">
        <Label size="note" muted>
          Firmware {details?.firmware ?? 'sin dato (se lee en la próxima lectura)'}
        </Label>
        <LinkRow title="Mediciones automáticas" detail={measurements} onPress={onConfigure} disabled={busy} />
        <LinkRow title="Desvincular la pulsera" destructive onPress={confirm} disabled={busy} />
      </Disclosure>
    </Card>
  );
}
