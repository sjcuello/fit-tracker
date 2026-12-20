import {
  DEVICE_CONFIG_SERVICE_ID,
  HuaweiLink,
  linkParamsRequest,
  parseLinkParams,
} from '@fit-tracker/protocols/huawei';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Button, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { HuaweiBle, androidBleTransport, nativeCipher, nativeRandomBytes, type ScanResult } from './modules/huawei-ble';
import { cryptoSelfTest } from './modules/huawei-ble/cryptoSelfTest';

const SCAN_MS = 10_000;

// Identifiers stay out of screenshots: only the last two address bytes, and no name suffix.
const maskAddress = (address: string) => `**:**:**:**:${address.slice(-5)}`;
const maskName = (name: string | null) => name?.replace(/-[^-\s]+$/, '-***') ?? '';

async function requestPermissions(): Promise<boolean> {
  const p = PermissionsAndroid.PERMISSIONS;
  const wanted =
    Platform.OS === 'android' && Platform.Version >= 31 ? [p.BLUETOOTH_SCAN, p.BLUETOOTH_CONNECT] : [p.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(wanted);
  return wanted.every((permission) => result[permission] === PermissionsAndroid.RESULTS.GRANTED);
}

/**
 * BLE diagnostics: scan, connect, ask LinkParams (unauthenticated read) and disconnect.
 * Nothing here writes settings or runs the HiChain bind: binding while another app owns the
 * band reset it once (docs/PROGRESS.md, step 6).
 */
export default function App() {
  const [devices, setDevices] = useState<ScanResult[]>([]);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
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
    setScanning(true);
    HuaweiBle.startScan();
    setTimeout(() => {
      HuaweiBle.stopScan();
      setScanning(false);
    }, SCAN_MS);
  }

  async function runCryptoSelfTest() {
    try {
      const failures = await cryptoSelfTest();
      append(failures.length === 0 ? 'Autoprueba cripto: OK' : `Autoprueba cripto FALLÓ: ${failures.join('; ')}`);
    } catch (error) {
      append(`Autoprueba cripto: error ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function readLinkParams(device: ScanResult) {
    HuaweiBle.stopScan();
    setScanning(false);
    setBusy(true);
    const label = `${maskName(device.name)} (${maskAddress(device.address)})`;
    const link = new HuaweiLink(androidBleTransport, { cipher: nativeCipher, randomBytes: nativeRandomBytes });
    try {
      append(`Conectando a ${label}…`);
      const mtu = await HuaweiBle.connect(device.address);
      append(`Conectado, MTU ${mtu}`);
      const tlv = await link.exchange({
        serviceId: DEVICE_CONFIG_SERVICE_ID,
        commandId: 0x01,
        tlv: linkParamsRequest(),
        sliced: false,
        timeoutMs: 5000,
      });
      const p = parseLinkParams(tlv);
      // The server nonce is left out on purpose.
      append(
        `LinkParams: protocolo ${p.protocolVersion}, slice ${p.sliceSize}, mtu ${p.mtu}, authVersion ${p.authVersion}, ` +
          `deviceSupportType ${p.deviceSupportType}, bondState ${p.bondState}, encryptMethod ${p.encryptMethod}`,
      );
    } catch (error) {
      append(`Error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      link.close();
      HuaweiBle.disconnect();
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Diagnóstico BLE</Text>
      <Button title={scanning ? 'Escaneando…' : 'Escanear (10 s)'} onPress={scan} disabled={scanning || busy} />
      <Button title="Autoprueba cripto" onPress={runCryptoSelfTest} disabled={busy} />
      <Text style={styles.section}>Dispositivos (tocá uno para leer LinkParams)</Text>
      {devices.map((d) => (
        <Pressable key={d.address} style={styles.device} disabled={busy} onPress={() => readLinkParams(d)}>
          <Text>
            {maskName(d.name)} · {maskAddress(d.address)} · {d.rssi} dBm
          </Text>
        </Pressable>
      ))}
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
  log: { flex: 1, backgroundColor: '#f6f6f6', padding: 8 },
  logLine: { fontFamily: Platform.OS === 'android' ? 'monospace' : undefined, fontSize: 12 },
});
