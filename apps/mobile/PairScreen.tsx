// Ajustes → Vincular la pulsera (change band-setup-ux): reset → find → accept on the band → configure → calibrate
// stress → first reading. The same writes Diagnóstico has, each only after the person chose it.

import { errorText, readableError, syncOwner } from '@fit-tracker/storage';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { storedSession } from './api';
import {
  bandDetails,
  bindBand,
  calibrateStress,
  configureSteps,
  openSession,
  pairedBand,
  readPairedBand,
  requestPermissions,
  storedAutomatic,
  storedBattery,
  withBand,
  type ConfigStep,
  type StepState,
} from './band';
import { openLocalDatabase } from './localDatabase';
import { log } from './log';
import { HuaweiBle, type ScanResult } from './modules/huawei-ble';
import { DAY_KINDS, describeSync, syncDay } from './syncDay';
import { useTheme } from './theme';
import { Action, Card, Label, Screen } from './ui';

type Phase = 'prepare' | 'scan' | 'accept' | 'configure' | 'stress' | 'read' | 'done';
type Choice = 'heartRate' | 'spo2' | 'stress';

const SCAN_MS = 10_000;
const ACCEPT_MS = 30_000;
const shortId = (address: string) => address.replace(/:/g, '').slice(-4);

const CHOICES: { key: 'time' | Choice; title: string; detail: string }[] = [
  { key: 'time', title: 'Hora y zona horaria', detail: 'Necesario para que los datos tengan la hora correcta.' },
  { key: 'heartRate', title: 'Frecuencia cardíaca automática', detail: 'Mide todo el día; gasta algo más de batería.' },
  { key: 'spo2', title: 'Oxígeno en sangre (SpO2) automático', detail: 'Mide durante el día y la noche; gasta algo más de batería.' },
  { key: 'stress', title: 'Estrés automático', detail: 'Necesita 1 minuto sentado y quieto para calibrarse.' },
];

const stateText = (step: ConfigStep, state: StepState | undefined) =>
  state === undefined
    ? ''
    : state === 'writing'
      ? 'escribiendo…'
      : state === 'done'
        ? step === 'time'
          ? '✓ lista'
          : '✓ activada'
        : state === 'unsupported'
          ? 'la pulsera no la admite'
          : `✗ no se pudo: ${state.failed}`;

/** `start` 'configure' skips to step 4 with the band already paired (Ajustes → Cambiar). */
export function PairScreen({ start = 'prepare', onDone }: { start?: 'prepare' | 'configure'; onDone: (where: 'today' | 'settings') => void }) {
  const { colors } = useTheme();
  const [phase, setPhase] = useState<Phase>(start);
  const [address, setAddress] = useState<string>();
  const [bands, setBands] = useState<ScanResult[]>([]);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [until, setUntil] = useState<number>();
  const [chosen, setChosen] = useState<Record<Choice, boolean>>({ heartRate: true, spo2: true, stress: true });
  const [states, setStates] = useState<Partial<Record<ConfigStep, StepState>>>({});
  const [stress, setStress] = useState<{ score: number; level: number } | 'lowSignal' | 'activated' | 'skipped'>();
  const [summary, setSummary] = useState<string[]>([]);
  const answer = useRef<(accepted: boolean) => void>(undefined);
  const [, tick] = useState(0);

  useEffect(() => {
    if (until === undefined) return;
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [until]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => (busy || onDone('settings'), true));
    return () => back.remove();
  }, [busy, onDone]);
  useEffect(() => {
    if (start === 'configure') void pairedBand().then((band) => setAddress(band?.address));
    const found = HuaweiBle.addListener('onScanResult', (result) => {
      if (!/huawei/i.test(result.name ?? '')) return;
      setBands((list) => (list.some((b) => b.address === result.address) ? list : [...list, result]));
    });
    return () => {
      found.remove();
      HuaweiBle.stopScan();
    };
  }, [start]);

  const seconds = until === undefined ? 0 : Math.max(0, Math.ceil((until - Date.now()) / 1000));

  /** Runs one step with the buttons off; a failure is shown in words and logged with its raw text. */
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await task();
    } catch (failure) {
      log(`Vincular la pulsera: ${errorText(failure)}`, { error: true });
      setError(readableError(failure));
    } finally {
      setBusy(false);
      setUntil(undefined);
    }
  };

  const scan = async () => {
    setError(undefined);
    if (!(await requestPermissions())) return setError('Falta el permiso de Bluetooth.');
    setPhase('scan');
    setBands([]);
    setScanning(true);
    HuaweiBle.startScan();
    setTimeout(() => {
      HuaweiBle.stopScan();
      setScanning(false);
    }, SCAN_MS);
  };

  const accept = (band: string) =>
    run(async () => {
      HuaweiBle.stopScan();
      setScanning(false);
      setAddress(band);
      setPhase('accept');
      setUntil(Date.now() + ACCEPT_MS);
      await bindBand(band);
      setPhase('configure');
    });

  const configure = (only?: ConfigStep[]) =>
    run(async () => {
      const steps: ConfigStep[] = only ?? ['time', ...(['heartRate', 'spo2'] as const).filter((k) => chosen[k])];
      await withBand(address!, async (link) => {
        const caps = await openSession(link, address!);
        await configureSteps(link, caps, steps, (step, state) => setStates((all) => ({ ...all, [step]: state })));
      });
    });

  const failed = (Object.entries(states) as [ConfigStep, StepState][]).filter(([, s]) => typeof s === 'object').map(([k]) => k);
  const configured = Object.keys(states).length > 0 && !busy && failed.length === 0;
  const afterConfigure = () => (chosen.stress ? setPhase('stress') : void finish());

  const calibrate = () =>
    run(async () => {
      setStress(undefined);
      const outcome = await withBand(address!, async (link) =>
        calibrateStress(link, await openSession(link, address!), {
          onMeasuring: setUntil,
          confirm: (score, level) => {
            setUntil(undefined);
            setStress({ score, level });
            return new Promise((resolve) => (answer.current = resolve));
          },
        }),
      );
      setStress(outcome === 'unsupported' ? 'skipped' : outcome);
    });

  /** The first reading on its own session (after the RR test the band reads badly in the same one), then the send. */
  const finish = () =>
    run(async () => {
      setPhase('read');
      await readPairedBand(true);
      const lines: string[] = [];
      const [battery, details, automatic, session] = await Promise.all([storedBattery(), bandDetails(), storedAutomatic(), storedSession()]);
      lines.push(`Batería ${battery ? `${battery.percent} %` : 'sin dato'} · Firmware ${details?.firmware ?? 'sin dato'}`);
      const active = [automatic.heartRate && 'frecuencia cardíaca', automatic.spo2 && 'SpO2', automatic.stress && 'estrés'].filter(Boolean);
      lines.push(active.length ? `Activas: ${active.join(', ')}` : 'Sin mediciones automáticas activadas desde esta app');
      // The first send of an account is confirmed in Hoy; after that it goes on its own.
      const owner = await syncOwner(await openLocalDatabase(DAY_KINDS.band.database));
      if (session && !session.synthetic && owner === session.userId) lines.push(describeSync(await syncDay('band', session)));
      else lines.push('Los datos se envían desde Hoy con «Actualizar».');
      setSummary(lines);
      setPhase('done');
    });

  const steps: Phase[] = ['prepare', 'scan', 'accept', 'configure', 'stress', 'read'];
  const doneStep = (p: Phase) => steps.indexOf(p) < steps.indexOf(phase === 'done' ? 'read' : phase) || phase === 'done';
  const Done = ({ text }: { text: string }) => <Label muted>✓ {text}</Label>;

  return (
    <Screen title={start === 'configure' ? 'Configurar la pulsera' : 'Vincular la pulsera'}>
      <Pressable accessibilityRole="button" onPress={() => onDone('settings')} disabled={busy} hitSlop={12} style={styles.link}>
        <Label color={busy ? colors.text2 : colors.action}>‹ Volver</Label>
      </Pressable>

      {start === 'prepare' && doneStep('scan') && <Done text="Pulsera restablecida" />}
      {start === 'prepare' && doneStep('configure') && <Done text={`Vinculada: HUAWEI Band 10 · ${shortId(address ?? '')}`} />}
      {doneStep('stress') && <Done text="Configurada" />}
      {doneStep('read') && chosen.stress && stress === 'activated' && <Done text="Estrés calibrado" />}

      {phase === 'prepare' && (
        <Card>
          <Label>Para vincularla con esta app, la pulsera tiene que estar recién restablecida.</Label>
          <Label>1. En la pulsera: Ajustes → Sistema → Restablecer. Se borra lo que tenga sin leer.</Label>
          <Label>2. Esperá a que muestre la pantalla de inicio y dejala cerca del teléfono.</Label>
          <Action title="Buscar la pulsera" onPress={() => void scan()} />
        </Card>
      )}

      {phase === 'scan' && (
        <Card>
          <Label>{scanning ? 'Buscando… (10 s)' : bands.length ? 'Tocá tu pulsera:' : 'No apareció ninguna pulsera.'}</Label>
          {bands.map((b) => (
            <Pressable
              key={b.address}
              accessibilityRole="button"
              accessibilityHint="Vincula esta pulsera"
              disabled={busy}
              onPress={() => void accept(b.address)}
              style={({ pressed }) => [styles.band, { backgroundColor: colors.surface2, opacity: pressed ? 0.6 : 1 }]}
            >
              <Label>HUAWEI Band 10 · {shortId(b.address)}</Label>
              <Label size="note" muted>
                {b.rssi >= -70 ? 'cerca' : 'lejos'}
              </Label>
            </Pressable>
          ))}
          {!scanning && (
            <>
              <Label size="note" muted>
                ¿No aparece? Revisá que el Bluetooth esté prendido y que la pulsera tenga batería.
              </Label>
              <Action kind="secondary" title="Buscar de nuevo" onPress={() => void scan()} />
            </>
          )}
        </Card>
      )}

      {phase === 'accept' && (
        <Card>
          <Label size="title">Aceptá el pedido en la pantalla de la pulsera</Label>
          {busy && <Label muted>Tenés 30 segundos. ⏳ {seconds} s</Label>}
          {!busy && error && address && <Action title="Intentar de nuevo" onPress={() => void accept(address)} />}
          {!busy && error && <Action kind="secondary" title="Buscar otra vez" onPress={() => void scan()} />}
        </Card>
      )}

      {phase === 'configure' && (
        <Card>
          <Label size="title">Configurar la pulsera</Label>
          {CHOICES.map(({ key, title, detail }) => {
            const fixed = key === 'time';
            const on = fixed || chosen[key];
            const state = key === 'stress' ? undefined : states[key];
            return (
              <Pressable
                key={key}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: fixed || busy || configured }}
                disabled={fixed || busy || configured}
                onPress={() => setChosen((c) => ({ ...c, [key]: !c[key as Choice] }))}
                style={styles.choice}
              >
                <Label>
                  {on ? '☑' : '☐'} {title}
                </Label>
                <Label size="note" muted>
                  {detail}
                </Label>
                {state && (
                  <Label size="note" color={typeof state === 'object' ? colors.error : undefined}>
                    {stateText(key as ConfigStep, state)}
                  </Label>
                )}
              </Pressable>
            );
          })}
          {Object.keys(states).length === 0 && <Action title={busy ? 'Configurando…' : 'Configurar'} onPress={() => void configure()} disabled={busy || !address} />}
          {!busy && failed.length > 0 && <Action title="Reintentar" onPress={() => void configure(failed)} />}
          {!busy && Object.keys(states).length > 0 && <Action kind={failed.length ? 'secondary' : 'primary'} title="Seguir" onPress={afterConfigure} />}
        </Card>
      )}

      {phase === 'stress' && (
        <Card>
          <Label size="title">Sentate y quedate quieto 1 minuto</Label>
          <Label>Con la pulsera ajustada a la muñeca. Si la pulsera pregunta algo, aceptalo.</Label>
          {busy && until !== undefined && <Label>⏳ 0:{String(seconds).padStart(2, '0')}</Label>}
          {busy && until === undefined && typeof stress !== 'object' && <Label muted>Preparando la pulsera…</Label>}
          {typeof stress === 'object' && (
            <>
              <Label>
                Resultado: puntaje {stress.score}, nivel {stress.level} (1 relajado a 4 alto)
              </Label>
              <Action title="Activar estrés" onPress={() => answer.current?.(true)} />
              <Action kind="secondary" title="Omitir" onPress={() => answer.current?.(false)} />
            </>
          )}
          {stress === 'lowSignal' && !busy && <Label>No alcanzó la señal para calibrar. Ajustá la pulsera y probá de nuevo.</Label>}
          {!busy && stress === undefined && <Action title="Empezar" onPress={() => void calibrate()} />}
          {!busy && stress === 'lowSignal' && <Action title="Reintentar" onPress={() => void calibrate()} />}
          {!busy && (stress === 'lowSignal' || stress === undefined) && <Action kind="secondary" title="Omitir" onPress={() => void finish()} />}
          {!busy && (stress === 'activated' || stress === 'skipped') && (
            <Action title="Seguir" onPress={() => void finish()} />
          )}
        </Card>
      )}

      {phase === 'read' && (
        <Card>
          <Label>{busy ? 'Leyendo la pulsera…' : 'No se pudo leer la pulsera.'}</Label>
          {!busy && <Action title="Intentar de nuevo" onPress={() => void finish()} />}
        </Card>
      )}

      {phase === 'done' && (
        <Card>
          <Label size="title">✓ Listo</Label>
          {summary.map((line) => (
            <Label key={line}>{line}</Label>
          ))}
          <Label size="note" muted>
            El sueño y el estrés aparecen después de la primera noche y la primera medición (cada ~30 min).
          </Label>
          <Action title={start === 'configure' ? 'Volver a Ajustes' : 'Ir a Hoy'} onPress={() => onDone(start === 'configure' ? 'settings' : 'today')} />
        </Card>
      )}

      <View accessibilityLiveRegion="polite">{error && <Label color={colors.error}>{error}</Label>}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start', paddingVertical: 4 },
  band: { minHeight: 56, padding: 12, borderRadius: 12, gap: 2 },
  choice: { minHeight: 48, paddingVertical: 6, gap: 2 },
});
