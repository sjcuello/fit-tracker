// The connection with the band, shared by the diagnostics and by "Mis datos".

import {
  HuaweiLink,
  authenticate,
  DEVICE_CONFIG_SERVICE_ID,
  discoverCapabilities,
  downloadFile,
  generateDeviceUuid,
  PRODUCT_INFO_COMMAND_ID,
  parseProductInfo,
  parseRri,
  productInfoRequest,
  readBatteryPercent,
  rriFileRequest,
  parseWorkoutCount,
  parseWorkoutTotals,
  supportsCommand,
  WORKOUT_COUNT_ID,
  WORKOUT_SERVICE_ID,
  WORKOUT_TOTALS_ID,
  workoutCountRequest,
  workoutTotalsRequest,
  type Capabilities,
  type Tlv,
  type WeatherReport,
} from '@fit-tracker/protocols/huawei';
import { errorText, getCursor, readBand, saveStressEntries, saveWorkouts, upsertDevice, type BandReading } from '@fit-tracker/storage';
import { PermissionsAndroid, Platform } from 'react-native';

import { localDeviceId, openLocalDatabase } from './localDatabase';
import { log } from './log';
import { pushWeather, readSetting, weatherIfDue, writeSetting } from './weather';
import { checkAlerts } from './weatherAlerts';
import { setDevicePaired, storedSession } from './api';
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
  if (bind) void reportPairing(true);
  link.setSession(result.session, result.link.sliceSize);
  return discoverCapabilities(link.exchange, result.link.sliceSize);
}

/** Stores what the band recorded since the last reading. Read-only on the band. */
export async function readAndStore(link: HuaweiLink, address: string, caps: Capabilities): Promise<BandReading> {
  const { expandCapabilities } = caps;
  const db = await openLocalDatabase();
  const id = await localDeviceId(db, address);
  // Read-only (0x01/0x07): the firmware for Settings. The serial number it also carries is not kept.
  const firmware = await link
    .exchange({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId: PRODUCT_INFO_COMMAND_ID, tlv: productInfoRequest(), sliced: true, timeoutMs: 5000 })
    .then((tlv) => parseProductInfo(tlv).softwareVersion, () => undefined);
  const commands = [...caps.commands.values()].reduce((n, list) => n + list.length, 0);
  await upsertDevice(db, { id, address, model: 'Huawei Band 10', firmware, capabilities: { services: caps.services.length, commands } });
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = Math.floor(Date.now() / 1000);
  const reading = await readBand(db, id, link, { expandCapabilities, timezone, now });
  await readStress(link, db, id, now);
  if (supportsCommand(caps, WORKOUT_SERVICE_ID, WORKOUT_COUNT_ID)) await readWorkouts(link, db, id, now);
  return reading;
}

type LocalDb = Awaited<ReturnType<typeof openLocalDatabase>>;

/** From the cursor, always the last day again (a measurement can arrive late), never more than 7 days back. */
const windowStart = async (db: LocalDb, id: string, kind: 'stress' | 'workouts', now: number) => {
  const cursor = await getCursor(db, id, kind);
  return Math.max(now - 7 * 86_400, Math.min(now - 86_400, cursor === undefined ? 0 : Math.floor(cursor / 1000)));
};

/** The band's workouts (change workout-screens), read-only, after the rest: a failure only skips them until the next reading. */
async function readWorkouts(link: HuaweiLink, db: LocalDb, id: string, now: number) {
  const ask = (commandId: number, tlv: Tlv) => link.exchange({ serviceId: WORKOUT_SERVICE_ID, commandId, tlv, sliced: true, timeoutMs: 5000 });
  try {
    const numbers = parseWorkoutCount(await ask(WORKOUT_COUNT_ID, workoutCountRequest(await windowStart(db, id, 'workouts', now), now)));
    const workouts = [];
    for (const { number } of numbers) workouts.push(parseWorkoutTotals(await ask(WORKOUT_TOTALS_ID, workoutTotalsRequest(number))));
    const saved = await saveWorkouts(db, id, workouts, now);
    log(`Entrenamientos: ${workouts.length} en la pulsera, ${saved} nuevos o cambiados`);
  } catch (failure) {
    log(`Entrenamientos sin leer: ${errorText(failure)}`);
  }
}

/**
 * The band's automatic stress measurements (change stress-storage), after the rest is stored: a failure only skips
 * them until the next reading. The last day is always read again, since a measurement can arrive late.
 */
async function readStress(link: HuaweiLink, db: LocalDb, id: string, now: number) {
  const from = await windowStart(db, id, 'stress', now);
  try {
    const file = parseRri(await downloadFile(link, rriFileRequest(from, now)));
    const saved = await saveStressEntries(db, id, file?.entries ?? [], now);
    log(`Estrés: ${file?.entries.length ?? 0} mediciones en el archivo, ${saved} nuevas o cambiadas`);
  } catch (failure) {
    log(`Estrés sin leer: ${errorText(failure)}`);
  }
}

export interface BandDetails {
  firmware?: string;
  /** Epoch milliseconds of the last reading that reached the band. */
  lastSeenAt?: number;
  capabilities?: { services: number; commands: number };
}

/** What Settings shows about the band, as the last reading left it. */
export async function bandDetails(): Promise<BandDetails | undefined> {
  const [row] = await (await openLocalDatabase(DAY_KINDS.band.database)).all<{
    firmware: string | null;
    last_seen_at: number | null;
    capabilities_json: string | null;
  }>('SELECT firmware, last_seen_at, capabilities_json FROM local_devices LIMIT 1');
  return (
    row && {
      ...(row.firmware ? { firmware: row.firmware } : {}),
      ...(row.last_seen_at ? { lastSeenAt: row.last_seen_at } : {}),
      ...(row.capabilities_json ? { capabilities: JSON.parse(row.capabilities_json) as BandDetails['capabilities'] } : {}),
    }
  );
}

const bandDevice = async () => storedDevice(await openLocalDatabase(DAY_KINDS.band.database));

/** The band this phone can read: stored and with its session key. Unpaired = the key was deleted. */
export async function pairedBand(): Promise<{ id: string; address: string } | undefined> {
  const device = await bandDevice();
  return device && (await secureStore.get(authTokenKey(device.address))) ? device : undefined;
}

/**
 * Local only (change band-unpair): deletes the session key, so the app stops reading the band. The device row stays,
 * because what was read still uploads with its id; nothing is written to the band.
 */
export async function unpairBand(): Promise<void> {
  const device = await bandDevice();
  if (device) await secureStore.delete(authTokenKey(device.address));
  log('Pulsera desvinculada en este teléfono');
  await reportPairing(false);
}

/**
 * Best effort: the API shows the band as unpaired (or paired again). Without an account or a connection it is only
 * logged; the band works the same.
 */
async function reportPairing(paired: boolean): Promise<void> {
  // ponytail: not retried; a queued PATCH if the web must always match while offline.
  const [session, device] = await Promise.all([storedSession(), bandDevice()]);
  if (!session || session.synthetic || !device) return;
  await setDevicePaired(session, device.id, paired).then(
    () => log(`La API sabe que la pulsera está ${paired ? 'vinculada' : 'desvinculada'}`),
    (failure: unknown) => log(`La API no se enteró de que la pulsera está ${paired ? 'vinculada' : 'desvinculada'}: ${errorText(failure)}`),
  );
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
  await writeSetting(BATTERY_KEY, { percent, at: Date.now() } satisfies BatteryReading);
}

/** The last battery level read from the band, if any. */
export const storedBattery = () => readSetting<BatteryReading>(BATTERY_KEY);
