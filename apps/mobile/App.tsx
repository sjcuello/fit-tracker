import {
  AUTOMATIC_HEART_RATE_ID,
  DEVICE_CONFIG_SERVICE_ID,
  HuaweiLink,
  authenticate,
  batteryLevelRequest,
  FITNESS_SERVICE_ID,
  FITNESS_TOTALS_ID,
  discoverCapabilities,
  downloadFile,
  enableAutomaticHeartRate,
  fetchStepRecords,
  fitnessTotalsRequest,
  generateDeviceUuid,
  hasExpandCapability,
  parseFitnessTotals,
  parseSequenceFile,
  parseSleepStages,
  parseSleepSummary,
  sleepDetailsFileRequest,
  sleepStagesStart,
  linkParamsRequest,
  parseBatteryLevel,
  parseLinkParams,
  setupDevice,
  supportsCommand,
} from '@fit-tracker/protocols/huawei';
import { saveSleepSession, saveStepSamples, upsertDevice } from '@fit-tracker/storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Button, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  HuaweiBle,
  androidBleTransport,
  nativeCipher,
  nativeHashes,
  nativeRandomBytes,
  secureStore,
  type ScanResult,
} from './modules/huawei-ble';
import { localDeviceId, openLocalDatabase } from './localDatabase';
import { DayScreen } from './DayScreen';
import type { DayKind } from './syncDay';
import { cryptoSelfTest } from './modules/huawei-ble/cryptoSelfTest';

const SCAN_MS = 10_000;
const DEVICE_UUID_KEY = 'huawei.deviceUuid';
const authTokenKey = (address: string) => `huawei.authToken.${address}`;
const BATTERY_LEVEL_ID = 0x08;

// Identifiers stay out of screenshots: only the last two address bytes, and no name suffix.
const maskAddress = (address: string) => `**:**:**:**:${address.slice(-5)}`;
const maskName = (name: string | null) => name?.replace(/-[^-\s]+$/, '-***') ?? '';
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function requestPermissions(): Promise<boolean> {
  const p = PermissionsAndroid.PERMISSIONS;
  const wanted =
    Platform.OS === 'android' && Platform.Version >= 31 ? [p.BLUETOOTH_SCAN, p.BLUETOOTH_CONNECT] : [p.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(wanted);
  return wanted.every((permission) => result[permission] === PermissionsAndroid.RESULTS.GRANTED);
}

async function deviceUuid(): Promise<string> {
  const stored = await secureStore.get(DEVICE_UUID_KEY);
  if (stored) return new TextDecoder().decode(stored);
  const uuid = generateDeviceUuid(nativeRandomBytes);
  await secureStore.set(DEVICE_UUID_KEY, new TextEncoder().encode(uuid));
  return uuid;
}

/**
 * BLE diagnostics: LinkParams (unauthenticated read), bind and reconnect. After authenticating it
 * only reads (capabilities, battery, steps/HR, sleep file): no settings are written to the band. Binding is only for a
 * band that was reset by hand: binding one still bound to another app reset it (PROGRESS, step 6),
 * so authenticate() aborts in that case.
 */
export default function App() {
  const [devices, setDevices] = useState<ScanResult[]>([]);
  const [selected, setSelected] = useState<ScanResult>();
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState<DayKind>();
  const [log, setLog] = useState<string[]>([]);
  const append = (line: string) => setLog((lines) => [...lines, `${new Date().toLocaleTimeString()}  ${line}`]);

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

  /** Connects, runs the step and always disconnects. */
  async function withLink(device: ScanResult, step: (link: HuaweiLink) => Promise<void>) {
    HuaweiBle.stopScan();
    setScanning(false);
    setBusy(true);
    const link = new HuaweiLink(androidBleTransport, { cipher: nativeCipher, randomBytes: nativeRandomBytes });
    try {
      append(`Conectando a ${maskName(device.name)} (${maskAddress(device.address)})…`);
      append(`Conectado, MTU ${await HuaweiBle.connect(device.address)}`);
      await step(link);
    } catch (error) {
      append(`Error: ${message(error)}`);
    } finally {
      link.close();
      HuaweiBle.disconnect();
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

  const authenticateAndRead = (device: ScanResult, bind: boolean, write?: 'setup' | 'heartRate') =>
    withLink(device, async (link) => {
      const authToken = bind ? undefined : await secureStore.get(authTokenKey(device.address));
      if (!bind && !authToken) throw new Error('No hay authToken guardado para esta pulsera: primero vincular');
      if (bind) append('Vinculando: aceptá el emparejamiento en la pulsera (30 s)…');
      const phoneModel = Platform.OS === 'android' ? Platform.constants.Model : 'iPhone';
      const result = await authenticate(
        link.exchange,
        { deviceUuid: await deviceUuid(), phoneModel, ...(authToken ? { authToken } : {}) },
        { hashes: nativeHashes, cipher: nativeCipher, randomBytes: nativeRandomBytes },
      );
      if (result.newAuthToken) {
        await secureStore.set(authTokenKey(device.address), result.newAuthToken);
        append('Vinculada: authToken guardado en el Keystore');
      }
      append(`Autenticada (${bind ? 'bind + reconexión' : 'reconexión'}), sesión ${result.session.secretKey.length * 8} bits`);
      link.setSession(result.session, result.link.sliceSize);

      const caps = await discoverCapabilities(link.exchange, result.link.sliceSize);
      const commands = [...caps.commands.values()].reduce((n, list) => n + list.length, 0);
      append(`Capacidades: ${caps.services.length} servicios, ${commands} comandos`);
      if (write === 'heartRate') {
        // Configuration write: only from the confirmed button.
        if (supportsCommand(caps, FITNESS_SERVICE_ID, AUTOMATIC_HEART_RATE_ID)) {
          await enableAutomaticHeartRate(link.exchange);
          append('FC automática: activada');
        } else {
          append('FC automática: la pulsera no declara el comando, no se escribió nada');
        }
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
      const battery = parseBatteryLevel(
        await link.exchange({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId: BATTERY_LEVEL_ID, tlv: batteryLevelRequest(), sliced: true, timeoutMs: 5000 }),
      );
      append(`Batería: ${battery.level ?? battery.multiLevel?.[0] ?? '?'} %`);
      await readHealthData(link, caps.expandCapabilities, device.address);
    });

  /** Read-only on the band: today's totals, the last 24 h of per-minute records and, if supported, the sleep file. Saved locally. */
  async function readHealthData(link: HuaweiLink, expandCapabilities: Uint8Array | undefined, address: string) {
    const now = Math.floor(Date.now() / 1000);
    const db = await openLocalDatabase();
    const deviceId = await localDeviceId(db, address);
    await upsertDevice(db, { id: deviceId, address, model: 'Huawei Band 10' });
    const totals = parseFitnessTotals(
      await link.exchange({ serviceId: FITNESS_SERVICE_ID, commandId: FITNESS_TOTALS_ID, tlv: fitnessTotalsRequest(), sliced: true, timeoutMs: 5000 }),
    );
    append(`Hoy: ${totals.steps} pasos, ${totals.calories} cal, ${totals.distance} m (unidades sin confirmar)`);

    const samples = (await fetchStepRecords(link.exchange, now - 86_400, now)).flatMap((r) => r.samples);
    const heartRates = samples.flatMap((s) => (s.heartRate ? [s.heartRate] : []));
    append(
      `24 h: ${samples.length} minutos, ${samples.reduce((n, s) => n + (s.steps ?? 0), 0)} pasos, ` +
        (heartRates.length ? `FC ${Math.min(...heartRates)}–${Math.max(...heartRates)} (${heartRates.length} muestras)` : 'sin FC'),
    );
    append(`Guardado local: ${await saveStepSamples(db, deviceId, samples, now)} minutos nuevos o cambiados`);

    if (!hasExpandCapability(expandCapabilities, 143)) return append('Sueño por diccionario: la pulsera no declara la capacidad 143');
    const file = parseSequenceFile(await downloadFile(link, sleepDetailsFileRequest(now - 2 * 86_400, now)));
    append(`Sueño (48 h): ${file.records.length} registros`);
    for (const record of file.records) {
      const summary = parseSleepSummary(record);
      const start = summary && sleepStagesStart(summary, hasExpandCapability(expandCapabilities, 199));
      const stages = start !== undefined && record.details ? parseSleepStages(record.details, start) : [];
      const minutes = (stage: string) => stages.filter((s) => s.stage === stage).reduce((n, s) => n + (s.end - s.start) / 60, 0);
      append(
        `  ${new Date(record.startTime * 1000).toLocaleString()}: score ${summary?.sleepScore ?? '?'}, HRV ${summary?.avgHrv ?? '?'} ms, ` +
          `profundo ${minutes('deep')} / ligero ${minutes('light')} / REM ${minutes('rem')} / despierto ${minutes('awake')} min`,
      );
      if (summary) {
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        await saveSleepSession(db, deviceId, { recordStart: record.startTime, recordEnd: record.endTime, timezone, summary, segments: stages });
        append('  guardada en la base local');
      }
    }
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

  if (day) return <DayScreen kind={day} onClose={() => setDay(undefined)} />;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Diagnóstico BLE</Text>
      <Button title="Mis datos" onPress={() => setDay('band')} disabled={scanning || busy} />
      <Button title="Ver datos simulados" onPress={() => setDay('simulated')} disabled={scanning || busy} />
      <Button title={scanning ? 'Escaneando…' : 'Escanear (10 s)'} onPress={scan} disabled={scanning || busy} />
      <Button title="Autoprueba cripto" onPress={() => cryptoSelfTest().then(
        (failures) => append(failures.length === 0 ? 'Autoprueba cripto: OK' : `Autoprueba cripto FALLÓ: ${failures.join('; ')}`),
        (error) => append(`Autoprueba cripto: error ${message(error)}`),
      )} disabled={busy} />
      <Text style={styles.section}>Dispositivos (tocá uno para elegirlo)</Text>
      {devices.map((d) => (
        <Pressable
          key={d.address}
          style={[styles.device, selected?.address === d.address && styles.selected]}
          disabled={busy}
          onPress={() => setSelected(d)}
        >
          <Text>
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
        </View>
      )}
      <Text style={styles.section}>Log</Text>
      <ScrollView style={styles.log}>
        {log.map((line, i) => (
          <Text key={i} style={styles.logLine}>
            {line}
          </Text>
        ))}
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, paddingTop: 56, gap: 8, backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: '600' },
  section: { marginTop: 12, fontWeight: '600' },
  device: { padding: 12, borderRadius: 8, backgroundColor: '#eef2f7' },
  selected: { backgroundColor: '#cfe0f5' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  log: { flex: 1, backgroundColor: '#f6f6f6', padding: 8 },
  logLine: { fontFamily: Platform.OS === 'android' ? 'monospace' : undefined, fontSize: 12 },
});
