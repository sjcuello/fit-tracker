// Settings → the paired band (master §11.5, settings-ui-redesign): on top of the Pulsera tab, whether it is connected, battery and
// when it was read, and "Leer ahora"; its details and how to let it go (change band-unpair) are a sub-screen. Unpairing
// is local plus a notice to the API: nothing is written to the band. Services and commands live in Diagnóstico.

import { shortTime } from '@fit-tracker/contracts';
import { readableError } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { bandDetails, pairedBand, storedAutomatic, storedBattery, type BandAutomatic, type BandDetails, type BatteryReading } from './band';
import { isHolding, isLinked, readPairedBand, unpairBand } from './bandLink';
import { log } from './log';
import { useTheme } from './theme';
import { Action, Card, InlineError, Label, LinkRow, Screen, useNotice } from './ui';

const day = (at: number) => new Date(at).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' });

export interface BandState {
  paired?: boolean;
  details?: BandDetails;
  battery?: BatteryReading;
  automatic: BandAutomatic;
  reload: () => Promise<void>;
}

/** What the phone knows about the paired band; `paired` stays undefined until it is read. */
export function useBand(): BandState {
  const [state, setState] = useState<Omit<BandState, 'reload'>>({ automatic: {} });
  const reload = async () =>
    setState({
      paired: (await pairedBand()) !== undefined,
      details: await bandDetails(),
      battery: await storedBattery(),
      automatic: await storedAutomatic(),
    });
  useEffect(() => void reload(), []);
  return { ...state, reload };
}

/** "FC · SpO2 · estrés", what this app turned on and the band accepted: the band cannot be asked, so the rest is unknown. */
export function automaticSummary(automatic: BandAutomatic): string {
  const on = [automatic.heartRate && 'FC', automatic.spo2 && 'SpO2', automatic.stress && 'estrés'].filter(Boolean);
  return on.length ? `Activadas: ${on.join(' · ')}` : 'FC, SpO2 y estrés: no activadas desde esta app';
}

export const LINKED = '● Conectada';
const linkText = () => (isLinked() ? LINKED : isHolding() ? '○ Conectando…' : '○ Se conecta para cada lectura');

/** The permanent link's state in words; it connects and drops on its own, so it is checked every 2 s while shown. */
export function useLinkText(): string {
  const [text, setText] = useState(linkText);
  useEffect(() => {
    const timer = setInterval(() => setText(linkText()), 2_000);
    return () => clearInterval(timer);
  }, []);
  return text;
}

/** `onPair` opens the pairing flow when there is no band. */
export function BandCard({ band, onPair }: { band: BandState; onPair: () => void }) {
  const { colors } = useTheme();
  const notify = useNotice();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const link = useLinkText();

  const readNow = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await readPairedBand(true);
      notify('Pulsera leída');
    } catch (failure) {
      setError(`No se pudo leer la pulsera. ${readableError(failure)}`);
    } finally {
      await band.reload();
      setBusy(false);
    }
  };

  if (band.paired === undefined) return null;
  if (!band.paired)
    return (
      <Card>
        <Label>No hay una pulsera vinculada.</Label>
        <Action title="Vincular la pulsera" onPress={onPair} />
      </Card>
    );
  const summary = `Batería ${band.battery ? `${band.battery.percent} %` : 'sin dato'} · ${band.details?.lastSeenAt ? `leída ${shortTime(band.details.lastSeenAt)}` : 'todavía sin leer'}`;
  return (
    <Card style={{ gap: 8 }}>
      <Label>Huawei Band 10</Label>
      <Label size="note" color={link === LINKED ? colors.action : colors.text2}>
        {link}
      </Label>
      <Label size="note" muted>
        {summary}
      </Label>
      <Action title={busy ? 'Leyendo…' : 'Leer ahora'} onPress={() => void readNow()} disabled={busy} />
      {error && <InlineError text={error} onRetry={() => void readNow()} />}
    </Card>
  );
}

/** Pulsera → Detalles y desvincular. */
export function BandDetailsScreen({ onBack }: { onBack: () => void }) {
  const notify = useNotice();
  const band = useBand();
  const [error, setError] = useState<string>();

  const unpair = () =>
    unpairBand().then(
      () => {
        notify('Pulsera desvinculada');
        onBack();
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

  const { automatic, details } = band;
  return (
    <Screen title="Detalles" back={{ label: 'Pulsera', onPress: onBack }}>
      <Card>
        <Label>Huawei Band 10</Label>
        <Label size="note" muted>
          Firmware {details?.firmware ?? 'sin dato (se lee en la próxima lectura)'}
        </Label>
        <Label size="note" muted>
          FC automática: {automatic.heartRate ? `activada el ${day(automatic.heartRate.at)}` : 'no activada desde esta app'}
        </Label>
        <Label size="note" muted>
          SpO2 automático: {automatic.spo2 ? `activado el ${day(automatic.spo2.at)}` : 'no activado desde esta app'}
        </Label>
        <Label size="note" muted>
          Estrés: {automatic.stress ? `calibrado el ${day(automatic.stress.at)} (puntaje ${automatic.stress.score})` : 'no activado desde esta app'}
        </Label>
      </Card>
      <Card>
        <LinkRow title="Desvincular la pulsera" destructive onPress={confirm} />
        {error && <InlineError text={error} onRetry={() => void unpair()} />}
      </Card>
    </Screen>
  );
}
