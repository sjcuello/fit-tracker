// The connection with the band, shared by the diagnostics and by "Mis datos".

import {
  HuaweiLink,
  authenticate,
  discoverCapabilities,
  generateDeviceUuid,
  readBatteryPercent,
  type Capabilities,
  type WeatherReport,
} from '@fit-tracker/protocols/huawei';
import { errorText, readBand, upsertDevice, type BandReading } from '@fit-tracker/storage';
import { PermissionsAndroid, Platform } from 'react-native';

import { localDeviceId, openLocalDatabase } from './localDatabase';
import { log } from './log';
import { pushWeather, weatherIfDue } from './weather';
import { checkAlerts } from './weatherAlerts';
import { HuaweiBle, androidBleTransport, nativeCipher, nativeHashes, nativeRandomBytes, secureStore } from './modules/huawei-ble';
import { DAY_KINDS, storedDevice } from './syncDay';

const DEVICE_UUID_KEY = 'huawei.deviceUuid';
const authTokenKey = (address: string) => `huawei.authToken.${address}`;

const wantedPermissions = () => {
  const p = PermissionsAndroid.PERMISSIONS;
  return Platform.OS === 'android' && Platform.Version >= 31 ? [p.BLUETOOTH_SCAN, p.BLUETOOTH_CONNECT] : [p.ACCESS_FINE_LOCATION];
};

export async function requestPermissions(): Promise<boolean> {
  const wanted = wantedPermissions();
  const result = await PermissionsAndroid.requestMultiple(wanted);
  return wanted.every((permission) => result[permission] === PermissionsAndroid.RESULTS.GRANTED);
}

/** Without a dialog: in the background there is no screen to ask on. */
export async function hasPermissions(): Promise<boolean> {
  return (await Promise.all(wantedPermissions().map((permission) => PermissionsAndroid.check(permission)))).every(Boolean);
}

async function deviceUuid(): Promise<string> {
  const stored = await secureStore.get(DEVICE_UUID_KEY);
  if (stored) return new TextDecoder().decode(stored);
  const uuid = generateDeviceUuid(nativeRandomBytes);
  await secureStore.set(DEVICE_UUID_KEY, new TextEncoder().encode(uuid));
  return uuid;
}

let inUse = false;

/** Connects, runs the step and always disconnects. One at a time: a second one would cut the first. */
export async function withBand<T>(address: string, step: (link: HuaweiLink, mtu: number) => Promise<T>): Promise<T> {
  if (inUse) throw new Error('La pulsera ya se está usando');
  inUse = true;
  const link = new HuaweiLink(androidBleTransport, { cipher: nativeCipher, randomBytes: nativeRandomBytes });
  try {
    return await step(link, await HuaweiBle.connect(address));
  } finally {
    link.close();
    HuaweiBle.disconnect();
    inUse = false;
  }
}

/** Authenticates, leaves the link encrypted and asks what the band supports. `bind` pairs a band that was just reset. */
export async function openSession(link: HuaweiLink, address: string, bind = false): Promise<Capabilities> {
  const authToken = bind ? undefined : await secureStore.get(authTokenKey(address));
  if (!bind && !authToken) throw new Error('Esta pulsera no está vinculada en este teléfono');
  const phoneModel = Platform.OS === 'android' ? Platform.constants.Model : 'iPhone';
  const result = await authenticate(
    link.exchange,
    { deviceUuid: await deviceUuid(), phoneModel, ...(authToken ? { authToken } : {}) },
    { hashes: nativeHashes, cipher: nativeCipher, randomBytes: nativeRandomBytes },
  );
  if (result.newAuthToken) await secureStore.set(authTokenKey(address), result.newAuthToken);
  link.setSession(result.session, result.link.sliceSize);
  return discoverCapabilities(link.exchange, result.link.sliceSize);
}

/** Stores what the band recorded since the last reading. Read-only on the band. */
export async function readAndStore(link: HuaweiLink, address: string, { expandCapabilities }: Capabilities): Promise<BandReading> {
  const db = await openLocalDatabase();
  const id = await localDeviceId(db, address);
  await upsertDevice(db, { id, address, model: 'Huawei Band 10' });
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return readBand(db, id, link, { expandCapabilities, timezone, now: Math.floor(Date.now() / 1000) });
}

/** The band this phone can read: stored and with its session key. Unpaired = the key was deleted. */
export async function pairedBand(): Promise<{ id: string; address: string } | undefined> {
  const device = await storedDevice(await openLocalDatabase(DAY_KINDS.band.database));
  return device && (await secureStore.get(authTokenKey(device.address))) ? device : undefined;
}

/**
 * Local only (change band-unpair): deletes the session key, so the app stops reading the band. The device row stays,
 * because what was read still uploads with its id; nothing is written to the band.
 */
export async function unpairBand(): Promise<void> {
  const device = await storedDevice(await openLocalDatabase(DAY_KINDS.band.database));
  if (device) await secureStore.delete(authTokenKey(device.address));
  log('Pulsera desvinculada en este teléfono');
}

/** One reading of the band already paired with this phone, without scanning for it. `ask` shows the permission dialog. */
export async function readPairedBand(ask = true): Promise<BandReading> {
  const device = await pairedBand();
  if (!device) throw new Error('Todavía no hay una pulsera vinculada. Vinculala desde el diagnóstico.');
  if (!(await (ask ? requestPermissions() : hasPermissions()))) throw new Error('Falta el permiso de Bluetooth');
  // The forecast is fetched before connecting; undefined when off, not due or unavailable.
  const weather = await weatherIfDue();
  // Alerts need only the network: checked alongside the reading, never failing it.
  const alerts = checkAlerts();
  try {
    return await readWithBand(device.address, weather);
  } finally {
    await alerts;
  }
}

function readWithBand(address: string, weather: WeatherReport | undefined): Promise<BandReading> {
  return withBand(address, async (link) => {
    const caps = await openSession(link, address);
    const reading = await readAndStore(link, address, caps);
    // After the reading is stored: a weather failure must not cost the data.
    if (weather) await pushWeather(link, caps, weather).catch((failure: unknown) => log(`Clima sin enviar: ${errorText(failure)}`, { error: true }));
    // The data is already stored: a battery that does not answer keeps its last known value.
    await readBatteryPercent(link.exchange).then(saveBattery, (failure: unknown) =>
      log(`Batería: no se pudo leer (${errorText(failure)})`),
    );
    return reading;
  });
}

const BATTERY_KEY = 'band.battery';

export interface BatteryReading {
  percent: number;
  /** Epoch milliseconds. */
  at: number;
}

async function saveBattery(percent: number | undefined): Promise<void> {
  if (percent === undefined) return;
  const value: BatteryReading = { percent, at: Date.now() };
  await (await openLocalDatabase(DAY_KINDS.band.database)).run(
    'INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [BATTERY_KEY, JSON.stringify(value)],
  );
}

/** The last battery level read from the band, if any. */
export async function storedBattery(): Promise<BatteryReading | undefined> {
  const [row] = await (await openLocalDatabase(DAY_KINDS.band.database)).all<{ value: string }>(
    'SELECT value FROM local_settings WHERE key = ?',
    [BATTERY_KEY],
  );
  return row && (JSON.parse(row.value) as BatteryReading);
}
