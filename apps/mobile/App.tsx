import {
  AUTOMATIC_HEART_RATE_ID,
  AUTOMATIC_SPO2_ID,
  DEVICE_CONFIG_SERVICE_ID,
  FITNESS_SERVICE_ID,
  FITNESS_TOTALS_ID,
  enableAutomaticHeartRate,
  enableAutomaticSpo2,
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
  setupDevice,
  supportsCommand,
  type Capabilities,
  type HuaweiLink,
  type Tlv,
  downloadFile,
  AUTOMATIC_STRESS_ID,
  DATA_SYNC_CONFIG_CAPABILITY_BIT,
  EMOTION_CAPABILITY_BIT,
  RRI_TEST_SERVICE_ID,
  STRESS_SERVICE_ID,
  measureRri,
  setAutomaticStress,
  stressCalibration,
  parseRri,
  rriFileRequest,
} from '@fit-tracker/protocols/huawei';
import { errorText } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';

import { openSession, readAndStore, requestPermissions, withBand } from './band';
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
  /** The operation in progress, and when its countdown ends (the stress calibration). */
  const [running, setRunning] = useState<{ title: string; until?: number }>();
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
    try {
      await withBand(device.address, (link, mtu) => {
        append(`Conectado, MTU ${mtu}`);
        return step(link);
      });
    } catch (error) {
      append(`Error: ${errorText(error)}`, { error: true });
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
      if (write === 'heartRate') {
        // Configuration write: only from the confirmed button.
        if (supportsCommand(caps, FITNESS_SERVICE_ID, AUTOMATIC_HEART_RATE_ID)) {
          await enableAutomaticHeartRate(link.exchange);
          append('FC automática: activada');
        } else {
          append('FC automática: la pulsera no declara el comando, no se escribió nada');
        }
      }
      if (write === 'spo2') {
        // Configuration write: only from the confirmed button.
        if (supportsCommand(caps, FITNESS_SERVICE_ID, AUTOMATIC_SPO2_ID)) {
          await enableAutomaticSpo2(link.exchange);
          append('SpO2 automático: activado');
        } else {
          append('SpO2 automático: la pulsera no declara el comando, no se escribió nada');
        }
      }
      if (write === 'stress' || write === 'stressOff') {
        // After the RR test the band answered reads with empty or rejected replies (20/12): no reading in the same session.
        await writeStress(link, caps, write === 'stress');
        return;
      }
      if (write === 'setup') {
        // Configuration writes (time, agreements, setup status...): only from the confirmed button.
        const results = await setupDevice(link, caps, {
          now: Math.floor(Date.now() / 1000),
          offsetMinutes: -new Date().getTimezoneOffset(),
          deviceName: device.name ?? 'HUAWEI Band 10',
        });
        for (const r of results) {
          append(`  ${r.step}: ${r.outcome}${r.outcome === 'rejected' ? ` (${r.status})` : r.outcome === 'failed' ? ` (${r.error})` : ''}`);
        }
      }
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
      append(`Estrés sin leer: ${errorText(error)}`, { error: true });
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
    if (reading.sleepError) append(`Sueño sin leer: ${reading.sleepError}`, { error: true });
    else append(`Sueño: ${reading.nights.length} registros`);
    for (const { recordStart, summary, segments } of reading.nights) {
      const minutes = (stage: string) => segments.filter((s) => s.stage === stage).reduce((n, s) => n + (s.end - s.start) / 60, 0);
      append(
        `  ${new Date(recordStart * 1000).toLocaleString()}: score ${summary.sleepScore ?? '?'}, HRV ${summary.avgHrv ?? '?'} ms, ` +
          `profundo ${minutes('deep')} / ligero ${minutes('light')} / REM ${minutes('rem')} / despierto ${minutes('awake')} min`,
      );
    }
  }

  /** Configuration write, only from the confirmed buttons: calibrates (60 s of live RR) and turns automatic stress on, or off. */
  async function writeStress(link: HuaweiLink, caps: Capabilities, on: boolean) {
    if (!supportsCommand(caps, STRESS_SERVICE_ID, AUTOMATIC_STRESS_ID) || (on && !supportsCommand(caps, RRI_TEST_SERVICE_ID, 0x01))) {
      append('Estrés: la pulsera no declara los comandos, no se escribió nada');
      return;
    }
    const emotion =
      hasExpandCapability(caps.expandCapabilities, EMOTION_CAPABILITY_BIT) &&
      hasExpandCapability(caps.expandCapabilities, DATA_SYNC_CONFIG_CAPABILITY_BIT);
    let calibration: ReturnType<typeof stressCalibration>;
    if (on) {
      // Huawhoop only got RR after the full post-auth init in the same session: run the setup writes first.
      const setup = await setupDevice(link, caps, {
        now: Math.floor(Date.now() / 1000),
        offsetMinutes: -new Date().getTimezoneOffset(),
        deviceName: 'HUAWEI Band 10',
      });
      append(`Configuración: ${setup.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
      append('Midiendo: 60 s quieto, sentado, con la pulsera ajustada…');
      setRunning({ title: 'Calibrando estrés', until: Date.now() + 60_000 });
      // Diagnostic while the protocol is unverified: what the band pushes during the test.
      const seen = new Map<string, { n: number; first: string }>();
      const stop = link.onUnsolicited((m) => {
        const key = `${hex(m.serviceId)}/${hex(m.commandId)}`;
        const body = m.kind === 'tlv' ? m.tlv.map((e) => `${hex(e.tag)}:${Array.from(e.value, hex).join('')}`).join(' ') : `raw ${m.payload.length}`;
        const entry = seen.get(key) ?? { n: 0, first: body.slice(0, 160) };
        entry.n++;
        seen.set(key, entry);
        // PermissionCheck: the band asked during the RR test and got no answer; ack it as Huawhoop does (0x01 permission, 0x02 status 0).
        if (m.serviceId === DEVICE_CONFIG_SERVICE_ID && m.commandId === 0x38 && m.kind === 'tlv') {
          const permission = m.tlv.find((e) => e.tag === 0x01)?.value;
          if (permission) {
            append(`La pulsera pidió el permiso ${Array.from(permission, hex).join('')}: confirmado`);
            link
              .send({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId: 0x38, tlv: [{ tag: 0x01, value: permission }, { tag: 0x02, value: Uint8Array.of(0, 0) }], sliced: true })
              .catch(() => undefined);
          }
        }
        // Acks GB and Huawhoop send: weather request 0x0F/0x04 (unencrypted) and music status 0x25/0x01.
        const ok = Uint8Array.of(0x00, 0x01, 0x86, 0xa0);
        if (m.serviceId === 0x0f && m.commandId === 0x04) {
          link.send({ serviceId: 0x0f, commandId: 0x04, tlv: [{ tag: 0x01, value: ok }], sliced: true, encrypt: false }).catch(() => undefined);
        }
        if (m.serviceId === 0x25 && m.commandId === 0x01) {
          link.send({ serviceId: 0x25, commandId: 0x01, tlv: [{ tag: 0x7f, value: ok }], sliced: true }).catch(() => undefined);
        }
      });
      const measurement = await measureRri(link);
      await new Promise((resolve) => setTimeout(resolve, 3000));
      stop();
      setRunning({ title: 'Calibrando estrés' });
      append(`${measurement.rri.length} intervalos RR válidos`, {
        detail: [`primeros: ${measurement.rri.slice(0, 12).join(' ')}`, ...[...seen].map(([key, { n, first }]) => `${key} ×${n}: ${first}`)],
      });
      calibration = stressCalibration(measurement);
      if (!calibration) {
        append('Estrés: muy poca señal para calibrar, no se escribió nada', { error: true });
        return;
      }
      append(`Puntaje ${calibration.score}, nivel ${calibration.level} (1 relajado a 4 alto)`);
      const accepted = await new Promise<boolean>((resolve) =>
        Alert.alert('Activar estrés', `Puntaje medido: ${calibration!.score} (nivel ${calibration!.level}). ¿Lo escribo en la pulsera como calibración?`, [
          { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Activar', onPress: () => resolve(true) },
        ], { cancelable: false }),
      );
      if (!accepted) {
        append('Estrés: cancelado, no se escribió nada');
        return;
      }
    }
    const result = await setAutomaticStress(link, calibration, emotion);
    const answer = (a?: boolean) => (a === undefined ? 'no enviado' : a ? 'respondió' : 'sin respuesta');
    append(`Estrés automático ${on ? 'activado' : 'desactivado'}: emotion ${answer(result.emotionAnswered)}, estrés ${answer(result.stressAnswered)}`);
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
        {write('Configuración inicial', confirmSetup)}
        {write('Vincular (solo recién reseteada)', confirmBind)}
      </Card>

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
