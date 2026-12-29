import {
  DEVICE_CONFIG_SERVICE_ID,
  FITNESS_SERVICE_ID,
  FITNESS_TOTALS_ID,
  fitnessTotalsRequest,
  WORKOUT_COUNT_ID,
  WORKOUT_SERVICE_ID,
  WORKOUT_TOTALS_ID,
  workoutCountRequest,
  workoutTotalsRequest,
  hasExpandCapability,
  linkParamsRequest,
  parseFitnessTotals,
  parseWorkoutCount,
  parseWorkoutTotals,
  parseLinkParams,
  readBatteryPercent,
  supportsCommand,
  type Capabilities,
  type HuaweiLink,
  type Tlv,
  downloadFile,
  parseRri,
  rriFileRequest,
} from '@fit-tracker/protocols/huawei';
import { errorText, noDataYet, readableError } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';

import { accelerometerTest, calibrateStress, configureSteps, disableStress, isHolding, openSession, readAndStore, requestPermissions, rriTest, startHolding, stopHolding, withBand } from './band';
import { clearLog, endLogGroup, log as append, logGroup, useLog } from './log';
import { useTheme } from './theme';
import { Action, Card, Label, Pill, Screen } from './ui';
import { HuaweiBle, type ScanResult } from './modules/huawei-ble';
import { cryptoSelfTest } from './modules/huawei-ble/cryptoSelfTest';
import { fetchWeather, pushWeather } from './weather';

const SCAN_MS = 10_000;
// Identifiers stay out of screenshots: only the last two address bytes, and no name suffix.
const maskAddress = (address: string) => `**:**:**:**:${address.slice(-5)}`;
const maskName = (name: string | null) => name?.replace(/-[^-\s]+$/, '-***') ?? '';

/**
 * BLE diagnostics: LinkParams (unauthenticated read), bind and reconnect. After authenticating it
 * only reads (capabilities, battery, steps/HR, sleep file): no settings are written to the band. Binding is only for a
 * band that was reset by hand: binding one still bound to another app reset it (PROGRESS, step 6),
 * so authenticate() aborts in that case.
 */
const hex = (n: number) => n.toString(16).padStart(2, '0');

/** Settings → Diagnóstico: the BLE tools and the live log of the whole app. */
export function Diagnostic({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const [devices, setDevices] = useState<ScanResult[]>([]);
  const [picked, setSelected] = useState<ScanResult>();
  const [scanning, setScanning] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [held, setHeld] = useState(isHolding);
  /** The operation in progress, and when its countdown ends (the stress calibration). */
  const [running, setRunning] = useState<{ title: string; until?: number }>();
  /** How the last operation ended, shown next to the buttons: the log puts it at the top, out of sight. */
  const [last, setLast] = useState<{ title: string; ok: boolean; at: string; error?: string }>();
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const [, tick] = useState(0);
  const busy = running !== undefined;
  const groups = useLog();
  useEffect(() => {
    if (!running?.until) return;
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [running?.until]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => (onClose(), true));
    return () => back.remove();
  }, [onClose]);

  useEffect(() => {
    const subscriptions = [
      HuaweiBle.addListener('onScanResult', (result) => {
        if (!result.name) return;
        setDevices((list) => (list.some((d) => d.address === result.address) ? list : [...list, result]));
      }),
      HuaweiBle.addListener('onScanFailed', ({ errorCode }) => append(`Scan falló (código ${errorCode})`, { error: true })),
      // Status 0 is the normal end of every operation: only an unexpected drop is worth a line.
      HuaweiBle.addListener('onDisconnect', ({ status }) => status !== 0 && append(`Desconectado (status GATT ${status})`, { error: true })),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, []);

  async function scan() {
    if (!(await requestPermissions())) return append('Permisos de Bluetooth denegados', { error: true });
    setDevices([]);
    setSelected(undefined);
    setScanning(true);
    HuaweiBle.startScan();
    setTimeout(() => {
      HuaweiBle.stopScan();
      setScanning(false);
    }, SCAN_MS);
  }

  async function withLink(device: ScanResult, title: string, step: (link: HuaweiLink) => Promise<void>) {
    HuaweiBle.stopScan();
    setScanning(false);
    setRunning({ title });
    logGroup(title);
    append(`Conectando a ${maskName(device.name)} (${maskAddress(device.address)})…`);
    const at = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    try {
      await withBand(device.address, (link, mtu) => {
        append(`Conectado, MTU ${mtu}`);
        return step(link);
      });
      setLast({ title, ok: true, at });
    } catch (error) {
      append(`Error: ${errorText(error)}`, { error: true });
      setLast({ title, ok: false, at, error: readableError(error) });
    } finally {
      endLogGroup();
      setRunning(undefined);
    }
  }

  const readLinkParams = (device: ScanResult) =>
    withLink(device, 'LinkParams', async (link) => {
      const p = parseLinkParams(
        await link.exchange({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId: 0x01, tlv: linkParamsRequest(), sliced: false, timeoutMs: 5000 }),
      );
      // The server nonce is left out on purpose.
      append(
        `LinkParams: protocolo ${p.protocolVersion}, slice ${p.sliceSize}, mtu ${p.mtu}, authVersion ${p.authVersion}, ` +
          `deviceSupportType ${p.deviceSupportType}, bondState ${p.bondState}, encryptMethod ${p.encryptMethod}`,
      );
    });

  const authenticateAndRead = (device: ScanResult, bind: boolean, write?: 'setup' | 'heartRate' | 'spo2' | 'stress' | 'stressOff') =>
    withLink(device, WRITE_TITLES[write ?? (bind ? 'bind' : 'read')], async (link) => {
      if (bind) append('Vinculando: aceptá el emparejamiento en la pulsera (30 s)…');
      const caps = await openSession(link, device.address, bind);
      append(bind ? 'Vinculada: authToken guardado en el Keystore' : 'Autenticada');
      const commands = [...caps.commands.values()].reduce((n, list) => n + list.length, 0);
      const expand = caps.expandCapabilities;
      // Firmware facts, no identifiers: what DEVICE_CAPABILITIES.md records. Folded: they rarely change.
      append(`Capacidades: ${caps.services.length} servicios, ${commands} comandos`, {
        detail: [
          ...[...caps.commands].map(([service, list]) => `${hex(service)}: ${list.map(hex).join(' ')}`),
          `ExpandCapability (${expand?.length ?? 0} bytes): ${expand ? Array.from(expand, hex).join('') : 'no'}`,
          `bit 143 (sueño por diccionario): ${hasExpandCapability(expand, 143)}, bit 199 (hora de acostarse): ${hasExpandCapability(expand, 199)}`,
        ],
      });
      if (write === 'stress') {
        // After the RR test the band answered reads with empty or rejected replies (20/12): no reading in the same session.
        await calibrateStress(link, caps, {
          onMeasuring: (until) => setRunning({ title: 'Calibrando estrés', until }),
          confirm: (score, level) =>
            new Promise<boolean>((resolve) =>
              Alert.alert('Activar estrés', `Puntaje medido: ${score} (nivel ${level}). ¿Lo escribo en la pulsera como calibración?`, [
                { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                { text: 'Activar', onPress: () => resolve(true) },
              ], { cancelable: false }),
            ),
        });
        return;
      }
      if (write === 'stressOff') return disableStress(link, caps);
      // Configuration writes: only from the confirmed buttons.
      if (write) await configureSteps(link, caps, [write === 'setup' ? 'time' : write], () => undefined);
      append(`Batería: ${(await readBatteryPercent(link.exchange)) ?? '?'} %`);
      await readHealthData(link, caps, device.address);
    });

  /** Read-only: the workouts of the last 7 days, to the live log only (not stored yet). */
  async function logWorkouts(link: HuaweiLink) {
    const ask = (commandId: number, tlv: Tlv) =>
      link.exchange({ serviceId: WORKOUT_SERVICE_ID, commandId, tlv, sliced: true, timeoutMs: 5000 });
    const now = Math.floor(Date.now() / 1000);
    const workouts = parseWorkoutCount(await ask(WORKOUT_COUNT_ID, workoutCountRequest(now - 7 * 86_400, now)));
    append(`Entrenamientos (7 días): ${workouts.length}`);
    const time = (s: number) => new Date(s * 1000).toLocaleString('es-AR', { day: 'numeric', hour: '2-digit', minute: '2-digit' });
    for (const { number } of workouts) {
      const t = parseWorkoutTotals(await ask(WORKOUT_TOTALS_ID, workoutTotalsRequest(number)));
      append(
        `  #${t.number} tipo ${t.type ?? '?'}: ${time(t.startTime)} a ${time(t.endTime)}, ${t.steps ?? '—'} pasos, ` +
          `${t.calories ?? '—'} cal, ${t.distance ?? '—'} m, FC ${t.minHeartRate ?? '—'}–${t.maxHeartRate ?? '—'}, duración ${t.duration ?? '—'}`,
      );
    }
  }

  /** Read-only: downloads the stress (RRI) file of the last 7 days and logs what it holds. */
  async function logStress(link: HuaweiLink) {
    const now = Math.floor(Date.now() / 1000);
    try {
      const data = await downloadFile(link, rriFileRequest(now - 7 * 86_400, now));
      const file = parseRri(data);
      append(`Estrés (archivo RRI): ${data.length} bytes, versión ${file?.version ?? '?'}, ${file?.entries.length ?? 0} registros`);
      for (const e of file?.entries.slice(-5) ?? []) {
        append(`  ${new Date(e.endTime * 1000).toLocaleString()}: puntaje ${e.score}, nivel ${e.level}, algoritmo ${e.algorithm}`);
      }
    } catch (error) {
      append(noDataYet(error) ? 'Estrés: la pulsera todavía no tiene mediciones' : `Estrés sin leer: ${errorText(error)}`, { error: !noDataYet(error) });
    }
  }

  /** Read-only on the band: today's totals, and what it recorded since the last reading. Saved locally. */
  async function readHealthData(link: HuaweiLink, caps: Capabilities, address: string) {
    const totals = parseFitnessTotals(
      await link.exchange({ serviceId: FITNESS_SERVICE_ID, commandId: FITNESS_TOTALS_ID, tlv: fitnessTotalsRequest(), sliced: true, timeoutMs: 5000 }),
    );
    append(`Hoy: ${totals.steps} pasos, ${totals.calories} cal, ${totals.distance} m (unidades sin confirmar)`);
    if (supportsCommand(caps, WORKOUT_SERVICE_ID, WORKOUT_COUNT_ID)) {
      // Diagnostic only: a failure here must not stop the reading that gets saved.
      await logWorkouts(link).catch((error: unknown) => append(`Entrenamientos sin leer: ${errorText(error)}`, { error: true }));
    }
    await logStress(link);

    const reading = await readAndStore(link, address, caps);
    append(
      `Desde ${new Date(reading.from * 1000).toLocaleString()}: ${reading.minutes} minutos leídos, ` +
        `${reading.saved} nuevos o cambiados, ${reading.malformed} ilegibles`,
    );
    if (reading.sleepError && noDataYet(reading.sleepError)) append('Sueño: la pulsera todavía no tiene una noche registrada');
    else if (reading.sleepError) append(`Sueño sin leer: ${reading.sleepError}`, { error: true });
    else append(`Sueño: ${reading.nights.length} registros`);
    for (const { recordStart, summary, segments } of reading.nights) {
      const minutes = (stage: string) => segments.filter((s) => s.stage === stage).reduce((n, s) => n + (s.end - s.start) / 60, 0);
      append(
        `  ${new Date(recordStart * 1000).toLocaleString()}: score ${summary.sleepScore ?? '?'}, HRV ${summary.avgHrv ?? '?'} ms, ` +
          `profundo ${minutes('deep')} / ligero ${minutes('light')} / REM ${minutes('rem')} / despierto ${minutes('awake')} min`,
      );
    }
  }

  function confirmStress(device: ScanResult, on: boolean) {
    Alert.alert(
      on ? 'Calibrar estrés' : 'Desactivar estrés',
      on
        ? 'Configura la sesión (hora y acuerdos, como Configuración inicial), mide 60 s tu frecuencia cardíaca (quieto y sentado) contestando los pedidos de permiso, clima y música de la pulsera y, si aceptás el resultado, activa la medición automática de estrés.'
        : 'Apaga en la pulsera la medición automática de estrés.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: on ? 'Calibrar' : 'Desactivar', onPress: () => authenticateAndRead(device, false, on ? 'stress' : 'stressOff') },
      ],
    );
  }

  /** Raw-signals lab (R1/R2), opt-in: the RR stream keeps the band's measuring screen on. */
  function confirmRri(device: ScanResult, minutes: number, baselineMinutes: number) {
    const title = `Prueba RRI ${minutes} min`;
    Alert.alert(
      title,
      `Abre ${minutes} min la medición de RR de la pulsera (la misma de Calibrar estrés: pantalla encendida, quieto y sentado)` +
        `${baselineMinutes ? ` y después queda ${baselineMinutes} min conectada sin medir, para comparar la batería` : ''}` +
        '. Si la pulsera pide el clima, se lo manda (como mucho una vez por minuto). No cambia ningún ajuste.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Empezar',
          onPress: () =>
            void withLink(device, title, async (link) => {
              const caps = await openSession(link, device.address);
              await rriTest(link, caps, minutes * 60_000, baselineMinutes * 60_000, (phase, until) => setRunning({ title: phase, until }));
            }),
        },
      ],
    );
  }

  /** Raw-signals lab A1, opt-in: a new write path, the accelerometer stream (DvLite). */
  function confirmAccelerometer(device: ScanResult) {
    Alert.alert(
      'Prueba de acelerómetro (60 s)',
      'Enciende 60 s el acelerómetro de la pulsera por un camino nuevo, que nunca se probó en la Band 10, y lo apaga al final. Dejá la pulsera quieta sobre la mesa y girala 90° a los 30 s.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Empezar',
          onPress: () =>
            void withLink(device, 'Prueba de acelerómetro', async (link) => {
              await openSession(link, device.address);
              await accelerometerTest(link, 60_000, (phase, until) => setRunning({ title: phase, until }));
            }),
        },
      ],
    );
  }

  function confirmAccelerometerCycle(device: ScanResult) {
    Alert.alert(
      'Acelerómetro ciclando cada 20 s (2 min)',
      'Enciende el acelerómetro 2 min en una sola conexión, apagándolo y encendiéndolo cada 20 s (antes de que la pulsera corte a los ~25 s), y lo apaga al final. Dejá la pulsera quieta sobre la mesa.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Empezar',
          onPress: () =>
            void withLink(device, 'Acelerómetro ciclando', async (link) => {
              await openSession(link, device.address);
              await accelerometerTest(link, 120_000, (phase, until) => setRunning({ title: phase, until }), 20_000);
            }),
        },
      ],
    );
  }

  /** A1 over several connections: the Band 10 refuses every DvLite command after its ~25 s burst on the same link. */
  function confirmAccelerometerRounds(device: ScanResult) {
    Alert.alert(
      'Acelerómetro reconectando (4 × 20 s)',
      'Cuatro veces: conecta, enciende el acelerómetro 20 s, lo apaga y desconecta. Mide si cada conexión nueva da otra ráfaga y cuánto tarda en volver. Dejá la pulsera quieta sobre la mesa.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Empezar',
          onPress: () =>
            void (async () => {
              const bursts: Awaited<ReturnType<typeof accelerometerTest>>[] = [];
              for (let round = 1; round <= 4; round++) {
                await withLink(device, `Acelerómetro, ronda ${round} de 4`, async (link) => {
                  await openSession(link, device.address);
                  bursts.push(await accelerometerTest(link, 20_000, (phase, until) => setRunning({ title: `${phase} (${round}/4)`, until })));
                });
              }
              logGroup('Acelerómetro reconectando');
              const gaps = bursts.slice(1).map((b, i) => (b.firstEpoch && bursts[i].lastEpoch ? `${((b.firstEpoch - bursts[i].lastEpoch) / 1000).toFixed(1)} s` : '—'));
              append(`Rondas con datos: ${bursts.filter((b) => b.packets > 0).length} de ${bursts.length}; paquetes ${bursts.map((b) => b.packets).join(', ')}; huecos entre ráfagas ${gaps.join(', ') || '—'}`);
              endLogGroup();
            })(),
        },
      ],
    );
  }

  /** Configuration write, only from the confirmed button: the forecast is fetched first, then written to the band. */
  async function sendWeatherNow(device: ScanResult) {
    const report = await fetchWeather();
    if (!report) return;
    await withLink(device, 'Enviar clima', async (link) => {
      await pushWeather(link, await openSession(link, device.address), report);
    });
  }

  function confirmWeather(device: ScanResult) {
    Alert.alert(
      'Enviar clima',
      'Pide el pronóstico a Open-Meteo con tu ubicación aproximada y lo escribe en la pulsera (unidad °C, estado actual y pronóstico). No manda la ubicación a la pulsera.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Enviar', onPress: () => void sendWeatherNow(device) },
      ],
    );
  }

  function confirmSpo2(device: ScanResult) {
    Alert.alert('SpO2 automático', 'Activa en la pulsera la medición automática de oxígeno en sangre. Gasta algo más de batería.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Activar', onPress: () => authenticateAndRead(device, false, 'spo2') },
    ]);
  }

  function confirmHeartRate(device: ScanResult) {
    Alert.alert('FC automática', 'Activa en la pulsera la medición automática de frecuencia cardíaca. Gasta algo más de batería.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Activar', onPress: () => authenticateAndRead(device, false, 'heartRate') },
    ]);
  }

  function confirmSetup(device: ScanResult) {
    Alert.alert(
      'Configuración inicial',
      'Escribe en la pulsera la hora, la aceptación de acuerdos y el fin del emparejamiento (como Gadgetbridge). Sin reset ni firmware.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Configurar', onPress: () => authenticateAndRead(device, false, 'setup') },
      ],
    );
  }

  function confirmBind(device: ScanResult) {
    Alert.alert(
      'Vincular la pulsera',
      'Solo con la pulsera recién reseteada desde su menú. Vas a tener que aceptar el emparejamiento en la pulsera.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Vincular', onPress: () => authenticateAndRead(device, true) },
      ],
    );
  }

  const visible = showAll ? devices : devices.filter((d) => /huawei/i.test(d.name ?? ''));
  // With a single band around there is nothing to choose.
  const selected = picked ?? (visible.length === 1 ? visible[0] : undefined);
  const toggle = (key: string) =>
    setUnfolded((keys) => {
      const next = new Set(keys);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const remaining = running?.until && Math.max(0, Math.ceil((running.until - Date.now()) / 1000));
  /** A compact row: the secondary actions are many, full-width buttons pushed the log off the screen. */
  const row = (title: string, onPress: () => void, disabled = busy || !selected) => (
    <Pressable
      key={title}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.listRow, { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }]}
    >
      <Label>{title}</Label>
      <Label muted>›</Label>
    </Pressable>
  );
  const write = (title: string, onPress: (device: ScanResult) => void) => row(title, () => selected && onPress(selected));

  return (
    <Screen title="Diagnóstico">
      <Pressable accessibilityRole="button" onPress={onClose} disabled={busy} hitSlop={12} style={styles.link}>
        <Label color={colors.action}>‹ Volver</Label>
      </Pressable>
      {running && (
        <Card style={{ backgroundColor: colors.surface2 }}>
          <Label>
            ● {running.title}…{remaining ? ` ${remaining} s` : ''}
          </Label>
        </Card>
      )}

      <Label size="note" muted style={styles.heading}>PULSERA</Label>
      <Card style={styles.gap}>
        {visible.length === 0 && (
          <Label muted>{scanning ? 'Buscando…' : devices.length ? 'Ninguna pulsera Huawei cerca.' : 'Escaneá para encontrar la pulsera.'}</Label>
        )}
        {visible.map((d) => (
          <Pressable
            key={d.address}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected?.address === d.address }}
            style={[styles.device, { backgroundColor: selected?.address === d.address ? colors.surface2 : undefined }]}
            disabled={busy}
            onPress={() => setSelected(d)}
          >
            <Label>{maskName(d.name)}</Label>
            <Label size="note" muted>
              {maskAddress(d.address)} · {d.rssi} dBm
            </Label>
          </Pressable>
        ))}
        <Action title={scanning ? 'Escaneando…' : 'Escanear (10 s)'} onPress={() => void scan()} disabled={scanning || busy} />
        <Pressable accessibilityRole="button" onPress={() => setShowAll(!showAll)} hitSlop={12} style={styles.link}>
          <Label size="note" color={colors.action}>{showAll ? 'Solo pulseras Huawei' : 'Mostrar todos los equipos'}</Label>
        </Pressable>
      </Card>

      <Label size="note" muted style={styles.heading}>LEER (NO CAMBIA NADA)</Label>
      <Card style={styles.gap}>
        <Action title="Reconectar y leer" onPress={() => void (selected && authenticateAndRead(selected, false))} disabled={busy || !selected} />
        {row('LinkParams', () => void (selected && readLinkParams(selected)))}
        {row(
          'Autoprueba cripto',
          () => {
            logGroup('Autoprueba cripto');
            void cryptoSelfTest()
              .then(
                (failures) => append(failures.length === 0 ? 'OK' : `FALLÓ: ${failures.join('; ')}`, { error: failures.length > 0 }),
                (error) => append(`Error ${errorText(error)}`, { error: true }),
              )
              .finally(endLogGroup);
          },
          busy,
        )}
        {row(
          held ? 'Cortar la conexión permanente' : 'Conexión permanente (prueba)',
          () => {
            if (held) stopHolding();
            else void startHolding().catch((error: unknown) => append(`Conexión permanente: ${errorText(error)}`, { error: true }));
            setHeld(!held);
          },
          busy,
        )}
      </Card>

      <View style={styles.row}>
        <Label size="note" muted style={styles.heading}>CAMBIAR LA PULSERA</Label>
        <Pill tone="error">escribe en la pulsera</Pill>
      </View>
      <Card>
        {write('Enviar clima ahora', confirmWeather)}
        {write('FC automática', confirmHeartRate)}
        {write('SpO2 automático', confirmSpo2)}
        {write('Calibrar estrés', (d) => confirmStress(d, true))}
        {write('Desactivar estrés', (d) => confirmStress(d, false))}
        {write('Prueba RRI 5 min', (d) => confirmRri(d, 5, 0))}
        {write('Prueba RRI 30 min + línea base', (d) => confirmRri(d, 30, 30))}
        {write('Prueba de acelerómetro (60 s)', confirmAccelerometer)}
        {write('Acelerómetro reconectando (4 × 20 s)', confirmAccelerometerRounds)}
        {write('Acelerómetro ciclando cada 20 s (2 min)', confirmAccelerometerCycle)}
        {write('Configuración inicial', confirmSetup)}
        {write('Vincular (solo recién reseteada)', confirmBind)}
      </Card>

      {running ? (
        <Label size="note" muted>
          Esperá a que termine {running.title}: los botones vuelven al terminar.
        </Label>
      ) : (
        last && (
          <Label size="note" color={last.ok ? undefined : colors.error}>
            {last.ok ? `Terminó bien: ${last.title}, ${last.at}` : `Falló: ${last.title}, ${last.at}. ${last.error}`}
          </Label>
        )
      )}

      <View style={styles.row}>
        <Label size="note" muted style={styles.heading}>REGISTRO</Label>
        <Pressable accessibilityRole="button" onPress={clearLog} disabled={busy} hitSlop={12}>
          <Label size="note" color={colors.action}>Limpiar</Label>
        </Pressable>
      </View>
      {groups.length === 0 && <Label muted>Sin registros.</Label>}
      {[...groups].reverse().map((group) => (
        <Card key={group.id}>
          <Label style={styles.groupTitle}>
            {group.time} · {group.title}
          </Label>
          {group.entries.map((entry, i) => {
            const key = `${group.id}:${i}`;
            const color = entry.error ? colors.error : undefined;
            // Inside an operation its title already has the time.
            const text = group.title === 'General' ? `${entry.time}  ${entry.text}` : entry.text;
            return (
              <View key={key}>
                {entry.detail ? (
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: unfolded.has(key) }} onPress={() => toggle(key)}>
                    <Label size="note" color={color}>
                      {unfolded.has(key) ? '▾' : '▸'} {text}
                    </Label>
                  </Pressable>
                ) : (
                  <Label size="note" color={color}>
                    {text}
                  </Label>
                )}
                {unfolded.has(key) &&
                  entry.detail?.map((line, j) => (
                    <Label key={j} size="note" muted style={styles.mono}>
                      {line}
                    </Label>
                  ))}
              </View>
            );
          })}
        </Card>
      ))}
    </Screen>
  );
}

const WRITE_TITLES = {
  read: 'Reconectar y leer',
  bind: 'Vincular',
  setup: 'Configuración inicial',
  heartRate: 'FC automática',
  spo2: 'SpO2 automático',
  stress: 'Calibrar estrés',
  stressOff: 'Desactivar estrés',
} as const;

const styles = StyleSheet.create({
  heading: { marginTop: 8, letterSpacing: 0.5 },
  gap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  device: { padding: 12, borderRadius: 12 },
  groupTitle: { fontWeight: '600', marginBottom: 4 },
  listRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  link: { alignSelf: 'flex-start', paddingVertical: 4 },
  mono: { fontFamily: Platform.OS === 'android' ? 'monospace' : undefined, paddingLeft: 12 },
});
