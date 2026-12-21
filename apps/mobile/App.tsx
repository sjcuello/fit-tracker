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
import { Alert, BackHandler, Button, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { openSession, readAndStore, requestPermissions, withBand } from './band';
import { log as append, useLog } from './log';
import { useTheme } from './theme';
import { HuaweiBle, type ScanResult } from './modules/huawei-ble';
import { cryptoSelfTest } from './modules/huawei-ble/cryptoSelfTest';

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
  const [selected, setSelected] = useState<ScanResult>();
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const log = useLog();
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
      HuaweiBle.addListener('onScanFailed', ({ errorCode }) => append(`Scan falló (código ${errorCode})`)),
      HuaweiBle.addListener('onDisconnect', ({ status }) => append(`Desconectado (status GATT ${status})`)),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, []);

  async function scan() {
    if (!(await requestPermissions())) return append('Permisos de Bluetooth denegados');
    setDevices([]);
    setSelected(undefined);
    setScanning(true);
    HuaweiBle.startScan();
    setTimeout(() => {
      HuaweiBle.stopScan();
      setScanning(false);
    }, SCAN_MS);
  }

  async function withLink(device: ScanResult, step: (link: HuaweiLink) => Promise<void>) {
    HuaweiBle.stopScan();
    setScanning(false);
    setBusy(true);
    append(`Conectando a ${maskName(device.name)} (${maskAddress(device.address)})…`);
    try {
      await withBand(device.address, (link, mtu) => {
        append(`Conectado, MTU ${mtu}`);
        return step(link);
      });
    } catch (error) {
      append(`Error: ${errorText(error)}`);
    } finally {
      setBusy(false);
    }
  }

  const readLinkParams = (device: ScanResult) =>
    withLink(device, async (link) => {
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
    withLink(device, async (link) => {
      if (bind) append('Vinculando: aceptá el emparejamiento en la pulsera (30 s)…');
      const caps = await openSession(link, device.address, bind);
      append(bind ? 'Vinculada: authToken guardado en el Keystore' : 'Autenticada');
      const commands = [...caps.commands.values()].reduce((n, list) => n + list.length, 0);
      append(`Capacidades: ${caps.services.length} servicios, ${commands} comandos`);
      // Firmware facts, no identifiers: what DEVICE_CAPABILITIES.md records.
      for (const [service, list] of caps.commands) append(`  ${hex(service)}: ${list.map(hex).join(' ')}`);
      const expand = caps.expandCapabilities;
      append(`  ExpandCapability (${expand?.length ?? 0} bytes): ${expand ? Array.from(expand, hex).join('') : 'no'}`);
      append(`  bit 143 (sueño por diccionario): ${hasExpandCapability(expand, 143)}, bit 199 (hora de acostarse): ${hasExpandCapability(expand, 199)}`);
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
      append(`Estrés sin leer: ${errorText(error)}`);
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
      await logWorkouts(link).catch((error: unknown) => append(`Entrenamientos sin leer: ${errorText(error)}`));
    }
    await logStress(link);

    const reading = await readAndStore(link, address, caps);
    append(
      `Desde ${new Date(reading.from * 1000).toLocaleString()}: ${reading.minutes} minutos leídos, ` +
        `${reading.saved} nuevos o cambiados, ${reading.malformed} ilegibles`,
    );
    if (reading.sleepError) append(`Sueño sin leer: ${reading.sleepError}`);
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
      append(`  configuración: ${setup.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
      append('Calibrando estrés: 60 s quieto, sentado, con la pulsera ajustada…');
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
            append(`  la pulsera pidió el permiso ${Array.from(permission, hex).join('')}: confirmado`);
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
      for (const [key, { n, first }] of seen) append(`  ${key} ×${n}: ${first}`);
      append(`  ${measurement.rri.length} intervalos RR válidos: ${measurement.rri.slice(0, 12).join(' ')}`);
      calibration = stressCalibration(measurement);
      if (!calibration) {
        append('Estrés: muy poca señal para calibrar, no se escribió nada');
        return;
      }
      append(`  puntaje ${calibration.score}, nivel ${calibration.level} (1 relajado a 4 alto)`);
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

  return (
    <View style={[styles.container, { backgroundColor: colors.page }]}>
      <Text style={[styles.title, { color: colors.text }]}>Diagnóstico</Text>
      <Button title="Volver" onPress={onClose} disabled={busy} />
      <Button title={scanning ? 'Escaneando…' : 'Escanear (10 s)'} onPress={scan} disabled={scanning || busy} />
      <Button title="Autoprueba cripto" onPress={() => cryptoSelfTest().then(
        (failures) => append(failures.length === 0 ? 'Autoprueba cripto: OK' : `Autoprueba cripto FALLÓ: ${failures.join('; ')}`),
        (error) => append(`Autoprueba cripto: error ${errorText(error)}`),
      )} disabled={busy} />
      <Text style={[styles.section, { color: colors.text }]}>Dispositivos (tocá uno para elegirlo)</Text>
      {devices.map((d) => (
        <Pressable
          key={d.address}
          style={[styles.device, { backgroundColor: selected?.address === d.address ? colors.surface2 : colors.surface }]}
          disabled={busy}
          onPress={() => setSelected(d)}
        >
          <Text style={{ color: colors.text }}>
            {maskName(d.name)} · {maskAddress(d.address)} · {d.rssi} dBm
          </Text>
        </Pressable>
      ))}
      {selected && (
        <View style={styles.actions}>
          <Button title="LinkParams" onPress={() => readLinkParams(selected)} disabled={busy} />
          <Button title="Vincular" onPress={() => confirmBind(selected)} disabled={busy} />
          <Button title="Reconectar" onPress={() => authenticateAndRead(selected, false)} disabled={busy} />
          <Button title="Configuración inicial" onPress={() => confirmSetup(selected)} disabled={busy} />
          <Button title="FC automática" onPress={() => confirmHeartRate(selected)} disabled={busy} />
          <Button title="SpO2 automático" onPress={() => confirmSpo2(selected)} disabled={busy} />
          <Button title="Calibrar estrés" onPress={() => confirmStress(selected, true)} disabled={busy} />
          <Button title="Desactivar estrés" onPress={() => confirmStress(selected, false)} disabled={busy} />
        </View>
      )}
      <Text style={[styles.section, { color: colors.text }]}>Registro en vivo</Text>
      <ScrollView style={[styles.log, { backgroundColor: colors.surface }]}>
        {log.map((line, i) => (
          <Text key={i} style={[styles.logLine, { color: colors.text }]}>
            {line}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, paddingTop: 56, gap: 8 },
  title: { fontSize: 20, fontWeight: '600' },
  section: { marginTop: 12, fontWeight: '600' },
  device: { padding: 12, borderRadius: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  log: { flex: 1, padding: 8, borderRadius: 12 },
  logLine: { fontFamily: Platform.OS === 'android' ? 'monospace' : undefined, fontSize: 12 },
});
