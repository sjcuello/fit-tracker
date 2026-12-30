// The connection with the band, shared by the diagnostics and by "Mis datos".

import {
  HuaweiLink,
  DATA_SYNC_CONFIG_ID,
  DATA_SYNC_SERVICE_ID,
  GOAL_CONFIG_IDS,
  goalRequest,
  parseGoals,
  type Goal,
  type GoalKind,
  AUTOMATIC_HEART_RATE_ID,
  AUTOMATIC_SPO2_ID,
  AUTOMATIC_STRESS_ID,
  DATA_SYNC_CONFIG_CAPABILITY_BIT,
  EMOTION_CAPABILITY_BIT,
  enableAutomaticHeartRate,
  enableAutomaticSpo2,
  FITNESS_SERVICE_ID,
  hasExpandCapability,
  measureRri,
  parseRriData,
  RRI_DATA_ID,
  RRI_TEST_SERVICE_ID,
  setAutomaticStress,
  setupDevice,
  STRESS_SERVICE_ID,
  stressCalibration,
  authenticate,
  DEVICE_CONFIG_SERVICE_ID,
  discoverCapabilities,
  downloadFile,
  generateDeviceUuid,
  HuaweiCodecError,
  PRODUCT_INFO_COMMAND_ID,
  parseProductInfo,
  parseRri,
  productInfoRequest,
  readBatteryPercent,
  rriFileRequest,
  parseWorkoutCount,
  parseWorkoutTotals,
  supportsCommand,
  tlvValue,
  WORKOUT_COUNT_ID,
  WORKOUT_SERVICE_ID,
  WORKOUT_TOTALS_ID,
  workoutCountRequest,
  workoutTotalsRequest,
  type Capabilities,
  type Tlv,
  type WorkoutTotals,
  type WeatherReport,
} from '@fit-tracker/protocols/huawei';
import { errorText, getCursor, readableError, readBand, saveStressEntries, saveWorkouts, upsertDevice, type BandReading } from '@fit-tracker/storage';
import type { GoalChange } from '@fit-tracker/algorithms';
import { workoutDuration, workoutName } from '@fit-tracker/contracts';
import { PermissionsAndroid, Platform } from 'react-native';

import { localDeviceId, openLocalDatabase } from './localDatabase';
import { log } from './log';
import { fetchWeather, pushWeather, readSetting, weatherIfDue, writeSetting } from './weather';
import { exportHealth } from './healthExport';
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

/**
 * Connects, runs the step and always disconnects. One at a time: a second one would cut the first. The permanent link
 * is paused meanwhile and comes back after (pairing, configuration, calibration, Diagnóstico).
 */
export async function withBand<T>(address: string, step: (link: HuaweiLink, mtu: number) => Promise<T>): Promise<T> {
  if (!holding) return connectAndRun(address, step);
  await stopHolding();
  try {
    return await connectAndRun(address, step);
  } finally {
    void startPermanentLink().catch((failure: unknown) => log(`Conexión permanente: ${errorText(failure)}`, { error: true }));
  }
}

async function connectAndRun<T>(address: string, step: (link: HuaweiLink, mtu: number) => Promise<T>): Promise<T> {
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
  if (supportsCommand(caps, WORKOUT_SERVICE_ID, WORKOUT_COUNT_ID)) await notifyFinishedWorkouts(await readWorkouts(link, db, id, now), now);
  // Every path to the band stores through here; awaited so a background task does not end mid-write.
  await exportHealth(id);
  return reading;
}

type LocalDb = Awaited<ReturnType<typeof openLocalDatabase>>;

/** From the cursor, always the last day again (a measurement can arrive late), never more than 7 days back. */
const windowStart = async (db: LocalDb, id: string, kind: 'stress' | 'workouts', now: number) => {
  const cursor = await getCursor(db, id, kind);
  return Math.max(now - 7 * 86_400, Math.min(now - 86_400, cursor === undefined ? 0 : Math.floor(cursor / 1000)));
};

/** The band's workouts (change workout-screens), read-only, after the rest: a failure only skips them until the next reading. */
async function readWorkouts(link: HuaweiLink, db: LocalDb, id: string, now: number): Promise<WorkoutTotals[]> {
  const ask = (commandId: number, tlv: Tlv) => link.exchange({ serviceId: WORKOUT_SERVICE_ID, commandId, tlv, sliced: true, timeoutMs: 5000 });
  try {
    const numbers = parseWorkoutCount(await ask(WORKOUT_COUNT_ID, workoutCountRequest(await windowStart(db, id, 'workouts', now), now)));
    const workouts = [];
    for (const { number } of numbers) {
      try {
        workouts.push(parseWorkoutTotals(await ask(WORKOUT_TOTALS_ID, workoutTotalsRequest(number))));
      } catch (failure) {
        // The band may refuse one workout's totals (status 123001 seen on 30/12); the rest still count. A timeout or a
        // lost link still stops the reading.
        if (!(failure instanceof HuaweiCodecError && failure.code === 'COMMAND_REJECTED')) throw failure;
        log(`Entrenamiento ${number} sin leer: ${errorText(failure)}`);
      }
    }
    const saved = await saveWorkouts(db, id, workouts, now);
    log(`Entrenamientos: ${workouts.length} en la pulsera, ${saved} nuevos o cambiados`);
    return workouts;
  } catch (failure) {
    log(`Entrenamientos sin leer: ${errorText(failure)}`);
    return [];
  }
}

/** End time (Unix seconds) of the last workout notified: kept on the phone, so a restart does not notify it again. */
const NOTIFIED_KEY = 'workouts.notified';

/**
 * "Otro terminado" / "10 min 5 s · 45 kcal · FC 92–141": workouts that ended in the last 15 min, once each
 * (band-live-workout). It replaces the "in progress" notification.
 */
async function notifyFinishedWorkouts(workouts: readonly WorkoutTotals[], now: number): Promise<void> {
  const last = (await readSetting<number>(NOTIFIED_KEY)) ?? 0;
  // Oldest first, so the stored end only moves forward.
  const fresh = workouts.filter((w) => now - w.endTime <= 15 * 60 && w.endTime > last).sort((a, b) => a.endTime - b.endTime);
  const hr = (v: number | undefined) => (v !== undefined && v >= 1 && v <= 254 ? v : undefined);
  for (const w of fresh) {
    const [low, high] = [hr(w.minHeartRate), hr(w.maxHeartRate)];
    const body = [
      w.duration === undefined ? 'duración sin dato' : workoutDuration(w.duration),
      w.calories === undefined ? 'kcal sin dato' : `${w.calories} kcal`,
      ...(low !== undefined && high !== undefined ? [`FC ${low}–${high}`] : []),
    ].join(' · ');
    if (!HuaweiBle.workoutNotification(`${workoutName(w.type)} terminado`, body)) return log('Ejercicio terminado: sin permiso de notificaciones');
    await writeSetting(NOTIFIED_KEY, w.endTime);
    log(`Ejercicio terminado avisado: ${workoutName(w.type)}, ${body}`);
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

/** Pairs a band that was just reset by hand: the person accepts on the band within 30 s. */
export const bindBand = (address: string) => withBand(address, (link) => openSession(link, address, true));

/**
 * Local only (change band-unpair): deletes the session key, so the app stops reading the band. The device row stays,
 * because what was read still uploads with its id; nothing is written to the band.
 */
export async function unpairBand(): Promise<void> {
  await stopHolding();
  const device = await bandDevice();
  if (device) await secureStore.delete(authTokenKey(device.address));
  // Re-pairing needs a reset, which turns every automatic measurement off.
  await writeSetting(AUTOMATIC_KEY, {});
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

/** With the permanent link on, the reading goes through it; a link that is reconnecting is woken and reads on connecting. */
function readWithBand(address: string, weather: WeatherReport | undefined): Promise<BandReading> {
  if (holding) {
    if (!held) {
      holding.wake();
      return Promise.reject(new Error('La conexión permanente está reconectando: lee al conectarse'));
    }
    return readHeld(weather);
  }
  return withBand(address, async (link) => readOnLink(link, address, await openSession(link, address), weather));
}

async function readOnLink(link: HuaweiLink, address: string, caps: Capabilities, weather: WeatherReport | undefined): Promise<BandReading> {
  const reading = await readAndStore(link, address, caps);
  // After the reading is stored: a weather failure must not cost the data.
  if (weather) await pushWeather(link, caps, weather).catch((failure: unknown) => log(`Clima sin enviar: ${errorText(failure)}`, { error: true }));
  // The data is already stored: a battery that does not answer keeps its last known value.
  await readBatteryPercent(link.exchange).then(saveBattery, (failure: unknown) =>
    log(`Batería: no se pudo leer (${errorText(failure)})`),
  );
  return reading;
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

const AUTOMATIC_KEY = 'band.automatic';

/** What this app turned on in the band and the band accepted, with when. The band cannot be asked. */
export interface BandAutomatic {
  heartRate?: { at: number };
  spo2?: { at: number };
  stress?: { at: number; score: number };
}

export const storedAutomatic = async () => (await readSetting<BandAutomatic>(AUTOMATIC_KEY)) ?? {};

async function remember(change: BandAutomatic): Promise<void> {
  await writeSetting(AUTOMATIC_KEY, { ...(await storedAutomatic()), ...change });
}

/** Configuration writes, each only after the person chose it. `time` is the initial setup: time, agreements, pairing end. */
export type ConfigStep = 'time' | 'heartRate' | 'spo2';
export type StepState = 'writing' | 'done' | 'unsupported' | { failed: string };

const setupNow = (link: HuaweiLink, caps: Capabilities, deviceName = 'HUAWEI Band 10') =>
  setupDevice(link, caps, { now: Math.floor(Date.now() / 1000), offsetMinutes: -new Date().getTimezoneOffset(), deviceName });

async function writeStep(link: HuaweiLink, caps: Capabilities, step: ConfigStep): Promise<StepState> {
  if (step === 'time') {
    const results = await setupNow(link, caps);
    log(`Configuración: ${results.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
    const bad = results.filter((r) => r.outcome === 'rejected' || r.outcome === 'failed').map((r) => r.step);
    return bad.length ? { failed: `la pulsera no aceptó ${bad.join(', ')}` } : 'done';
  }
  const [command, enable, key] =
    step === 'heartRate'
      ? ([AUTOMATIC_HEART_RATE_ID, enableAutomaticHeartRate, 'heartRate'] as const)
      : ([AUTOMATIC_SPO2_ID, enableAutomaticSpo2, 'spo2'] as const);
  if (!supportsCommand(caps, FITNESS_SERVICE_ID, command)) return 'unsupported';
  await enable(link.exchange);
  await remember({ [key]: { at: Date.now() } });
  return 'done';
}

/** Runs the chosen writes in order on one session. A failed one does not stop the rest. */
export async function configureSteps(
  link: HuaweiLink,
  caps: Capabilities,
  steps: readonly ConfigStep[],
  onStep: (step: ConfigStep, state: StepState) => void,
): Promise<void> {
  for (const step of steps) {
    onStep(step, 'writing');
    const state = await writeStep(link, caps, step).catch((failure: unknown): StepState => ({ failed: readableError(failure) }));
    log(`${step}: ${typeof state === 'string' ? state : `falló (${state.failed})`}`);
    onStep(step, state);
  }
}

/**
 * During an RR test the band asks for permission, weather and music and waits for an answer; this answers them as
 * Huawhoop does. `seen` counts every push by service/command: a diagnostic while the protocol is unverified.
 */
function answerBandRequests(link: HuaweiLink, onWeatherRequest?: () => void) {
  const seen = new Map<string, { n: number; first: string }>();
  const stop = link.onUnsolicited((m) => {
    const key = `${hex(m.serviceId)}/${hex(m.commandId)}`;
    const body = m.kind === 'tlv' ? describe(m.tlv) : `raw ${m.payload.length}`;
    const entry = seen.get(key) ?? { n: 0, first: body.slice(0, 160) };
    entry.n++;
    seen.set(key, entry);
    // Change band-goals-research, passive probe: DataSync 0x37 in full (goals would come as in.huawei.motion), any other
    // push only the first time. Unanswered on purpose; nothing is sent.
    if (m.serviceId === 0x37 || entry.n === 1) log(`Pulsera mandó ${key}: ${m.serviceId === 0x37 ? body : entry.first}`);
    // Change band-goals: a goal changed on the band arrives on its own.
    if (m.kind === 'tlv' && m.serviceId === DATA_SYNC_SERVICE_ID && m.commandId === DATA_SYNC_CONFIG_ID) void saveGoals(parseGoals(m.tlv));
    // PermissionCheck: the band asked during the RR test and got no answer; ack it as Huawhoop does (0x01 permission, 0x02 status 0).
    // With the link held, from this request on (~25 s after connecting) the band rejects reads with 100004, whether
    // answered with status 0, 1 or not at all (29/12).
    if (m.serviceId === DEVICE_CONFIG_SERVICE_ID && m.commandId === 0x38 && m.kind === 'tlv') {
      const permission = m.tlv.find((e) => e.tag === 0x01)?.value;
      if (permission) {
        log(`La pulsera pidió el permiso ${Array.from(permission, hex).join('')}: confirmado`);
        link
          .send({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId: 0x38, tlv: [{ tag: 0x01, value: permission }, { tag: 0x02, value: Uint8Array.of(0, 0) }], sliced: true })
          .catch(() => undefined);
      }
    }
    // PhoneInfo (0x01/0x10): the band lists the tags it wants; unanswered it asks 3 times and then rejects music,
    // weather and workout reads with 100004 (29/12, hypothesis under test). Same answer as Gadgetbridge
    // (DeviceConfig.PhoneInfo.Request), including its Huawei Health version 16.1.3.320.
    if (m.serviceId === DEVICE_CONFIG_SERVICE_ID && m.commandId === 0x10 && m.kind === 'tlv' && !m.tlv.some((e) => e.tag === 0x7f)) {
      const empty = new Uint8Array(0);
      const answer: Tlv = m.tlv
        .filter((e) => e.tag !== 0x00 && e.tag !== 0x0f)
        .map(({ tag }) => ({
          tag,
          value: tag === 0x02 || tag === 0x04 || tag === 0x15 ? empty : tag === 0x08 ? tlvValue.string('14') : tag === 0x11 ? tlvValue.u32(1_600_103_320) : tlvValue.u8(0),
        }));
      link.send({ serviceId: DEVICE_CONFIG_SERVICE_ID, commandId: 0x10, tlv: answer, sliced: true }).catch(() => undefined);
    }
    // Acks GB and Huawhoop send: weather request 0x0F/0x04 (unencrypted) and music status 0x25/0x01.
    const ok = Uint8Array.of(0x00, 0x01, 0x86, 0xa0);
    if (m.serviceId === 0x0f && m.commandId === 0x04 && onWeatherRequest) onWeatherRequest();
    else if (m.serviceId === 0x0f && m.commandId === 0x04) {
      link.send({ serviceId: 0x0f, commandId: 0x04, tlv: [{ tag: 0x01, value: ok }], sliced: true, encrypt: false }).catch(() => undefined);
    }
    if (m.serviceId === 0x25 && m.commandId === 0x01) {
      link.send({ serviceId: 0x25, commandId: 0x01, tlv: [{ tag: 0x7f, value: ok }], sliced: true }).catch(() => undefined);
    }
  });
  return { seen, stop };
}

// Permanent link (change band-live-link, ADR 0014): on by default, a switch in Pulsera goes back to a connection every
// 15 min. While held, readings (the 15 min task, "Actualizar") go through it: `held` is the connected link.
let holding: { stop: () => Promise<void>; wake: () => void } | undefined;
let held: { link: HuaweiLink; caps: Capabilities; address: string } | undefined;
let heldReading: Promise<BandReading> | undefined;

export const isHolding = () => holding !== undefined;
/** True while the permanent link has the band connected and set up. */
export const isLinked = () => held !== undefined;

/** One reading at a time over the held link: a second request while one runs gets the same one. */
function readHeld(weather?: WeatherReport): Promise<BandReading> {
  if (!held) return Promise.reject(new Error('La pulsera no está conectada'));
  const { link, address, caps } = held;
  heldReading ??= readOnLink(link, address, caps, weather).finally(() => (heldReading = undefined));
  return heldReading;
}

const PERMANENT_KEY = 'band.permanentLink';
/** On unless turned off in Pulsera. */
export const permanentLinkOn = async () => (await readSetting<boolean>(PERMANENT_KEY)) ?? true;
export async function setPermanentLink(on: boolean): Promise<void> {
  await writeSetting(PERMANENT_KEY, on);
  if (on) await startPermanentLink();
  else await stopHolding();
}

let starting: Promise<void> | undefined;

/**
 * At app start, on return and after any other use of the band: the permanent link if it is on, the band is paired and
 * Bluetooth is allowed. One start at a time (opening the app fires two at once).
 */
export function startPermanentLink(): Promise<void> {
  starting ??= (async () => {
    const device = await pairedBand();
    if (!holding && device && (await permanentLinkOn()) && (await hasPermissions())) startHolding(device.address);
  })().finally(() => (starting = undefined));
  return starting;
}

/** Opens the paired band and keeps it open, reconnecting 30 s after a drop, until stopHolding(). */
function startHolding(address: string): void {
  let stopped = false;
  let wake = () => {};
  let ended: Promise<void> = Promise.resolve();
  holding = { stop: () => ((stopped = true), wake(), ended), wake: () => wake() };
  HuaweiBle.startKeepAlive();
  log('Conexión permanente: encendida');
  ended = (async () => {
    while (!stopped) {
      const weather = await weatherIfDue();
      try {
        await connectAndRun(address, async (link) => {
          const caps = await openSession(link, address);
          // Gadgetbridge's post-auth setup on every connection, as Gadgetbridge does (time, account, agreements, setup and
          // connect status). With only 0x01/0x35, ~25 s after connecting the band asked a permission (0x01/0x38) and then
          // rejected every request with 100004, music state included, so it kept asking ~9 times a second (29/12).
          const setup = await setupNow(link, caps);
          log(`Conexión permanente: configuración ${setup.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
          // As Gadgetbridge answers: a bare ack makes the band ask again ~10 times a second (29/12). Weather gets the
          // full forecast (at most once a minute) and music its state (see below), so a band that keeps asking is not
          // answered in a loop.
          let forecast = weather;
          let weatherAnswered = 0;
          const { seen, stop } = answerBandRequests(link, () => {
            if (Date.now() - weatherAnswered < 60_000) return;
            weatherAnswered = Date.now();
            void (async () => {
              forecast ??= await fetchWeather();
              if (forecast) await pushWeather(link, caps, forecast);
            })().catch((failure: unknown) => log(`Clima sin enviar: ${errorText(failure)}`));
          });
          // Music (Gadgetbridge HuaweiMusicManager / AsynchronousResponse): the band asks for the state (0x25/0x01) and
          // sends buttons and volume (0x25/0x03); each gets an ack, then the state (0x25/0x02). Music starting or
          // stopping on the phone sends the state too (onMusicChange). Without notification access there is no title:
          // only whether something plays and the volume.
          const ok = Uint8Array.of(0x00, 0x01, 0x86, 0xa0);
          const sendMusicState = (pressed?: number) => {
            const { playing, volume, maxVolume } = HuaweiBle.musicState();
            // android.media.session.PlaybackState: 2 paused, 3 playing. A press is not reflected yet when this runs.
            const state = pressed === 1 ? 3 : pressed === 2 ? 2 : playing ? 3 : 2;
            const info = [
              { tag: 0x01, value: tlvValue.string('') },
              { tag: 0x02, value: tlvValue.string('') },
              { tag: 0x03, value: tlvValue.u8(state) },
              { tag: 0x04, value: tlvValue.u8(maxVolume) },
              { tag: 0x05, value: tlvValue.u8(volume) },
            ];
            link.send({ serviceId: 0x25, commandId: 0x02, tlv: info, sliced: true }).catch(() => undefined);
          };
          const musicChange = HuaweiBle.addListener('onMusicChange', ({ playing }) => {
            log(`Música: ${playing ? 'suena' : 'paró'} en el teléfono`);
            sendMusicState();
          });
          // android.view.KeyEvent: play 126, pause 127, previous 88, next 87.
          const MEDIA_KEYS: Record<number, number> = { 1: 126, 2: 127, 3: 88, 4: 87 };
          let musicAnswered = 0;
          const stopMusic = link.onUnsolicited((m) => {
            if (m.serviceId !== 0x25 || m.kind !== 'tlv') return;
            if (m.commandId === 0x01) {
              // Each time the music screen opens the band asks and waits: only a burst is cut, not the next opening.
              if (Date.now() - musicAnswered < 2_000) return;
              musicAnswered = Date.now();
              sendMusicState();
            } else if (m.commandId === 0x03) {
              const button = m.tlv.find((e) => e.tag === 0x01)?.value.at(-1);
              const volume = m.tlv.find((e) => e.tag === 0x02)?.value.at(-1);
              // Neither a button nor a volume: no answer. Answering it made the band send it again ~3 times a second.
              if (button === undefined && volume === undefined) return;
              if (button !== undefined && MEDIA_KEYS[button]) HuaweiBle.mediaKey(MEDIA_KEYS[button]);
              else if (button === 5 || button === 6) HuaweiBle.adjustMusicVolume(button === 5);
              if (volume !== undefined) HuaweiBle.setMusicVolume(volume);
              // 100 = left the music screen: no answer, as Gadgetbridge.
              if (button === 100 && volume === undefined) return;
              link.send({ serviceId: 0x25, commandId: 0x03, tlv: [{ tag: 0x7f, value: ok }], sliced: true }).catch(() => undefined);
              // No 100 ms wait as Gadgetbridge: JS timers stall in the background (a 100 ms one ran 5 min late).
              sendMusicState(button);
            }
          });
          const readNow = () => void readHeld().catch((failure: unknown) => log(`Lectura: ${errorText(failure)}`, { error: true }));
          // Workouts (band-live-workout). The band lists one only once it ends. It signals a start with 0x01/0x3D 01:02
          // and an end with 0x07/0x0F (29/12): the start shows "in progress" with a chronometer, the end reads the band,
          // and the reading turns it into the summary.
          const stopWorkouts = link.onUnsolicited((m) => {
            if (m.kind !== 'tlv') return;
            if (m.serviceId === DEVICE_CONFIG_SERVICE_ID && m.commandId === 0x3d) {
              const state = m.tlv.find((e) => e.tag === 0x01)?.value.at(-1);
              // ponytail: 02 = workout started, seen once; Gadgetbridge calls it WearStatus, so other values are only logged.
              if (state !== 0x02) return log(`Pulsera: estado ${state ?? '—'} (01/3d)`);
              const shown = HuaweiBle.workoutNotification('Ejercicio en curso', `Desde las ${new Date().toTimeString().slice(0, 5)}`, Date.now());
              log(`Ejercicio empezado${shown ? '' : ': sin permiso de notificaciones'}`);
            } else if (m.serviceId === 0x07 && m.commandId === 0x0f) {
              // 01:08 came at a workout's end, 01:03 after goals changed on the band (29/12), which the 0x37 push
              // already brings: no reading for it. Any other value still reads, since it may be new data.
              const kind = m.tlv.find((e) => e.tag === 0x01)?.value.at(-1);
              if (kind === 0x03) return log('Pulsera: objetivos cambiados (07/0f 01:03), sin lectura');
              readNow();
            }
          });
          held = { link, caps, address };
          log('Conexión permanente: conectada');
          // Reconnecting also catches up: what the band recorded while apart is read now, with the weather if due.
          void readHeld(weather).catch((failure: unknown) => log(`Lectura: ${errorText(failure)}`, { error: true }));
          const since = Date.now();
          // Until the band drops the link or stopHolding() is called.
          await new Promise<void>((resolve) => {
            const subscription = HuaweiBle.addListener('onDisconnect', () => done());
            const done = () => (subscription.remove(), resolve());
            wake = done;
            if (stopped) done();
          });
          held = undefined;
          stop();
          stopMusic();
          musicChange.remove();
          stopWorkouts();
          const pushes = [...seen].map(([key, { n }]) => `${key}×${n}`).join(' ') || 'nada';
          const after = stopped ? await readBatteryPercent(link.exchange).catch(() => undefined) : undefined;
          log(`Conexión permanente: ${stopped ? 'cortada a pedido' : 'se cortó'} después de ${Math.round((Date.now() - since) / 60_000)} min; la pulsera mandó: ${pushes}${after === undefined ? '' : `; batería ${after} %`}`);
        });
      } catch (failure) {
        log(`Conexión permanente: ${errorText(failure)}`, { error: true });
      }
      // ponytail: a JS timer, which stalls in the background (29/12); the 15 min reading wakes it (readWithBand), so
      // a lost link is back within 15 min at worst. A native timer if that proves too slow.
      if (!stopped) await new Promise<void>((resolve) => ((wake = resolve), setTimeout(resolve, 30_000)));
    }
    HuaweiBle.stopKeepAlive();
    holding = undefined;
    log('Conexión permanente: apagada');
  })();
}

/** Resolves once the link is closed and the band free. */
export const stopHolding = async () => holding?.stop();

export type StressOutcome = 'activated' | 'skipped' | 'lowSignal' | 'unsupported';

const hex = (n: number) => n.toString(16).padStart(2, '0');
const describe = (tlv: Tlv) => tlv.map((e) => `${hex(e.tag)}:${Array.from(e.value, hex).join('')}`).join(' ');

// Activity goals (change band-goals): DataSync config 0x37/0x01, as Gadgetbridge. The band sends one when it is changed
// on it (29/12); setting them goes over the permanent link.
const GOALS_KEY = 'band.goals';
export const GOAL_KINDS = Object.keys(GOAL_CONFIG_IDS) as GoalKind[];
/** The last value of each goal the phone heard of, with when. A goal never heard of is unknown, not 0. */
export type BandGoals = Partial<Record<GoalKind, { value: number; at: number }>>;
export const storedGoals = async () => (await readSetting<BandGoals>(GOALS_KEY)) ?? {};

// Every value each goal had and since when, for the streaks in Historial (change history-goal-streaks). It starts with
// the goals already stored; older ones are not known.
const GOAL_HISTORY_KEY = 'band.goals.history';
export type GoalHistory = Partial<Record<GoalKind, GoalChange[]>>;
export async function storedGoalHistory(): Promise<GoalHistory> {
  const history = await readSetting<GoalHistory>(GOAL_HISTORY_KEY);
  if (history) return history;
  const goals = await storedGoals();
  return Object.fromEntries(Object.entries(goals).map(([kind, g]) => [kind, [g]]));
}

async function saveGoals(goals: Goal[]): Promise<void> {
  if (!goals.length) return;
  const stored = await storedGoals();
  const history = await storedGoalHistory();
  for (const g of goals) {
    stored[g.kind] = { value: g.value, at: g.at ?? Date.now() };
    (history[g.kind] ??= []).push(stored[g.kind]!);
  }
  await writeSetting(GOALS_KEY, stored);
  await writeSetting(GOAL_HISTORY_KEY, history);
  log(`Objetivos de la pulsera: ${goals.map((g) => `${g.kind} ${g.value}`).join(', ')}`);
}

/**
 * Sets one goal (steps, kcal, minutes or hours) over the permanent link. The band does not answer (29/12, as Gadgetbridge
 * expects), so it is sent without waiting. It cannot be asked for them either: a configAction 2 query went unanswered.
 */
export async function setGoal(kind: GoalKind, value: number): Promise<void> {
  if (!held) throw new Error('La pulsera no está conectada: activá la conexión permanente y esperá a que conecte');
  await held.link.send({ serviceId: DATA_SYNC_SERVICE_ID, commandId: DATA_SYNC_CONFIG_ID, tlv: goalRequest(kind, value), sliced: true });
  await saveGoals([{ kind, value }]);
}

/**
 * Configuration write: 60 s of live RR (the person still and seated), then, if `confirm` accepts the score, the
 * calibration and automatic stress. After the RR test the band answers reads badly: read in another session.
 */
export async function calibrateStress(
  link: HuaweiLink,
  caps: Capabilities,
  hooks: { onMeasuring: (until: number) => void; confirm: (score: number, level: number) => Promise<boolean> },
): Promise<StressOutcome> {
  if (!supportsCommand(caps, STRESS_SERVICE_ID, AUTOMATIC_STRESS_ID) || !supportsCommand(caps, RRI_TEST_SERVICE_ID, 0x01)) {
    log('Estrés: la pulsera no declara los comandos, no se escribió nada');
    return 'unsupported';
  }
  // Huawhoop only got RR after the full post-auth init in the same session: run the setup writes first.
  const setup = await setupNow(link, caps);
  log(`Configuración: ${setup.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
  log('Midiendo: 60 s quieto, sentado, con la pulsera ajustada…');
  hooks.onMeasuring(Date.now() + 60_000);
  const { seen, stop } = answerBandRequests(link);
  let measurement;
  try {
    measurement = await measureRri(link);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  } finally {
    stop();
  }
  log(`${measurement.rri.length} intervalos RR válidos`, {
    detail: [`primeros: ${measurement.rri.slice(0, 12).join(' ')}`, ...[...seen].map(([key, { n, first }]) => `${key} ×${n}: ${first}`)],
  });
  const calibration = stressCalibration(measurement);
  if (!calibration) {
    log('Estrés: muy poca señal para calibrar, no se escribió nada');
    return 'lowSignal';
  }
  log(`Puntaje ${calibration.score}, nivel ${calibration.level} (1 relajado a 4 alto)`);
  if (!(await hooks.confirm(calibration.score, calibration.level))) {
    log('Estrés: omitido, no se escribió nada');
    return 'skipped';
  }
  const result = await setAutomaticStress(link, calibration, emotionCapable(caps));
  log(`Estrés automático activado: emotion ${answer(result.emotionAnswered)}, estrés ${answer(result.stressAnswered)}`);
  await remember({ stress: { at: Date.now(), score: calibration.score } });
  return 'activated';
}

/** Configuration write: turns automatic stress off. */
export async function disableStress(link: HuaweiLink, caps: Capabilities): Promise<void> {
  if (!supportsCommand(caps, STRESS_SERVICE_ID, AUTOMATIC_STRESS_ID)) {
    log('Estrés: la pulsera no declara los comandos, no se escribió nada');
    return;
  }
  const result = await setAutomaticStress(link, undefined, emotionCapable(caps));
  log(`Estrés automático desactivado: emotion ${answer(result.emotionAnswered)}, estrés ${answer(result.stressAnswered)}`);
  const { stress: _off, ...rest } = await storedAutomatic();
  await writeSetting(AUTOMATIC_KEY, rest);
}

const emotionCapable = (caps: Capabilities) =>
  hasExpandCapability(caps.expandCapabilities, EMOTION_CAPABILITY_BIT) && hasExpandCapability(caps.expandCapabilities, DATA_SYNC_CONFIG_CAPABILITY_BIT);
const answer = (a?: boolean) => (a === undefined ? 'no enviado' : a ? 'respondió' : 'sin respuesta');

const RRI_REOPEN_MS = 180_000;

/** What the RR stream gave in one window (raw-signals-lab R1/R2). */
const describeRri = (samples: { rri: number; sqi: number; at: number }[], pushes: number[], from: number, until: number) => {
  const valid = samples.filter((s) => s.sqi > 0);
  // Whole minutes only: the few ms the closing takes are not a minute without signal.
  const minutes = Math.max(1, Math.floor((until - from) / 60_000));
  const perMinute = Array.from({ length: minutes }, (_, i) => valid.filter((s) => Math.floor((s.at - from) / 60_000) === i).length);
  const sqi = new Map<number, number>();
  for (const s of samples) sqi.set(s.sqi, (sqi.get(s.sqi) ?? 0) + 1);
  const edges = [from, ...pushes, until];
  const gaps = edges.slice(1).map((t, i) => t - edges[i]).filter((g) => g > 3000);
  const clock = (t: number) => new Date(t).toLocaleTimeString('es-AR');
  log(`RR: ${valid.length} válidos de ${samples.length}, en ${pushes.length} paquetes`, {
    detail: [
      `por minuto: ${perMinute.join(' ')}`,
      `SQI: ${[...sqi].sort(([a], [b]) => a - b).map(([q, n]) => `${q}×${n}`).join(' ')}`,
      `huecos de más de 3 s: ${gaps.length}${gaps.length ? `, el mayor ${Math.round(Math.max(...gaps) / 1000)} s` : ''}`,
      `primer paquete ${pushes[0] ? clock(pushes[0]) : '—'}, último ${pushes.at(-1) ? clock(pushes.at(-1)!) : '—'}, cierre ${clock(until)}`,
      `RR (ms) primeros: ${valid.slice(0, 12).map((s) => s.rri).join(' ')}`,
    ],
  });
};

/**
 * Raw-signals lab, opt-in (R1/R2): opens the RR stream for `ms` (the same write as the stress calibration) and logs
 * coverage, SQI, gaps and battery; with `baselineMs`, then stays connected without the stream to compare the battery.
 */
export async function rriTest(
  link: HuaweiLink,
  caps: Capabilities,
  ms: number,
  baselineMs: number,
  onPhase: (title: string, until: number) => void,
) {
  if (!supportsCommand(caps, RRI_TEST_SERVICE_ID, 0x01)) return log('RRI: la pulsera no declara el comando, no se envió nada');
  // An ack makes the band ask for the weather several times a second during the stream; the weather itself stops it
  // (raw-signals-lab 1.4). Not in the 60 s stress calibration: the send pauses the RR for about a minute.
  const report = await fetchWeather();
  let weatherSends = 0;
  let lastWeather = 0;
  const sendWeather = () => {
    // At most one send a minute: the requests come several times a second.
    if (!report || Date.now() - lastWeather < 60_000) return;
    lastWeather = Date.now();
    weatherSends++;
    void pushWeather(link, caps, report).catch((e: unknown) => log(`Clima sin enviar: ${errorText(e)}`, { error: true }));
  };
  const battery = async (when: string) =>
    log(`Batería ${when}: ${await readBatteryPercent(link.exchange).then((p) => `${p ?? '?'} %`, (e: unknown) => `sin leer (${errorText(e)})`)}`);
  const setup = await setupNow(link, caps);
  log(`Configuración: ${setup.map((r) => `${r.step} ${r.outcome}`).join(', ')}`);
  await battery('antes');
  const samples: { rri: number; sqi: number; at: number }[] = [];
  const pushes: number[] = [];
  // Without a forecast the band gets the ack, as before.
  const { seen, stop } = answerBandRequests(link, report ? sendWeather : undefined);
  const stopRri = link.onUnsolicited((m) => {
    if (m.serviceId !== RRI_TEST_SERVICE_ID || m.commandId !== RRI_DATA_ID || m.kind !== 'tlv') return;
    const at = Date.now();
    pushes.push(at);
    samples.push(...parseRriData(m.tlv).map((s) => ({ ...s, at })));
  });
  const from = Date.now();
  onPhase('Prueba RRI: midiendo', from + ms);
  let opens = 0;
  try {
    // The band ends the stream by itself after ~3 min 20 s (R1, 21/12): reopen it every 3 min.
    while (Date.now() - from < ms) {
      opens++;
      await measureRri(link, Math.min(RRI_REOPEN_MS, ms - (Date.now() - from)));
    }
  } finally {
    stopRri();
    stop();
  }
  const until = Date.now();
  describeRri(samples, pushes, from, until);
  const others = [...seen].filter(([k]) => k !== `${hex(RRI_TEST_SERVICE_ID)}/${hex(RRI_DATA_ID)}`);
  if (report) log(`Clima enviado como respuesta: ${weatherSends} ${weatherSends === 1 ? 'vez' : 'veces'}`);
  log(`Aperturas: ${opens}. Otros paquetes de la pulsera: ${others.map(([k, { n }]) => `${k}×${n}`).join(' ') || 'ninguno'}`, {
    detail: others.map(([k, { first }]) => `${k} primero: ${first}`),
  });
  await battery('después del stream');
  if (!baselineMs) return;
  onPhase('Prueba RRI: línea base sin stream', Date.now() + baselineMs);
  await new Promise((resolve) => setTimeout(resolve, baselineMs));
  await battery('después de la línea base');
}

const DVLITE_SERVICE_ID = 0x30;
const DVLITE_DATA_ID = 0x01;
const DVLITE_CONTROL_ID = 0x02;
const ACCELEROMETER = 33;
/** MID; HIGH is unknown for the accelerometer (raw-signals-lab design). */
const DVLITE_RATE_MID = 2;
/** m/s² per LSB as Band 9 reports it (SAA DvLiteSensor.java); unverified on Band 10. */
const BAND9_ACC_SCALE = 0.0023928226;

// ponytail: inline until A1 passes; then port DvLiteSensor to packages/protocols with tests (raw-signals-lab design).
/** DMSDP SET_PARAMETER as SAA sends it: TLV 0x01 = 00 02 + ASCII text ending in \0. */
function dvLiteControl(sensorId: number, seq: number, method: 'ENABLE' | 'DISABLE'): Tlv {
  const body = `msdp_trigger_method: ${method}`;
  const text =
    `SET_PARAMETER * DMSDP/1.0\r\nServiceType: 2048\r\nDataSessionID: ${sensorId}\r\nCSeq: ${seq}\r\nDataVersion: 2\r\n` +
    `Rate: ${DVLITE_RATE_MID}\r\nContent-Type: text/parameters\r\nContent-Length: ${body.length}\r\n\r\n${body}\0`;
  return [{ tag: 0x01, value: Uint8Array.from([0x00, 0x02, ...Array.from(text, (c) => c.charCodeAt(0))]) }];
}

/**
 * Raw-signals lab A1, opt-in: turns the accelerometer on for `ms` (a new write path, DvLite 0x30/0x02) and off in
 * `finally`, then waits 5 s to see that the stream stops. Logs replies, rate, scale and the dominant axis every 10 s.
 */
export async function accelerometerTest(link: HuaweiLink, ms: number, onPhase: (title: string, until: number) => void, cycleMs = 0) {
  const pushes: { at: number; counter: number; epoch: number; xyz: number[]; length: number }[] = [];
  const raw: string[] = [];
  const replies: string[] = [];
  let afterOff = 0;
  let off = false;
  let seq = 1;
  const reEnables: number[] = [];
  const stop = link.onUnsolicited((m) => {
    if (m.serviceId !== DVLITE_SERVICE_ID) return;
    if (m.commandId !== DVLITE_DATA_ID || m.kind !== 'tlv') {
      const body = m.kind === 'tlv' ? describe(m.tlv) : `raw ${m.payload.length}`;
      return void replies.push(`${hex(m.serviceId)}/${hex(m.commandId)} ${body.slice(0, 120)}`);
    }
    const value = m.tlv.find((e) => e.tag === 0x01)?.value;
    if (!value || value.length < 17 + 6 || value[0] !== ACCELEROMETER) return;
    if (off) return void afterOff++;
    // The Band 9 layout is unverified on Band 10: keep the first packets as they came.
    if (raw.length < 3) raw.push(`${value.length} B: ${Array.from(value.slice(0, 48), hex).join('')}`);
    const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
    const u64 = (at: number) => view.getUint32(at) * 2 ** 32 + view.getUint32(at + 4);
    const xyz: number[] = [];
    for (let at = 17; at + 6 <= value.length; at += 6) xyz.push(view.getInt16(at, true), view.getInt16(at + 2, true), view.getInt16(at + 4, true));
    pushes.push({ at: Date.now(), counter: u64(1), epoch: u64(9), xyz, length: value.length });
  });
  const answers = answerBandRequests(link);
  const from = Date.now();
  try {
    await link.send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'ENABLE'), sliced: true });
    log('Acelerómetro: ENABLE enviado. Dejá la pulsera quieta sobre la mesa y girala 90° a los 30 s');
    onPhase('Acelerómetro: midiendo', from + ms);
    // SAA re-enables the sensor after 10 s without samples: the Band 10 stops by itself at ~25 s.
    while (Date.now() - from < ms) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const last = pushes.at(-1)?.at ?? from;
      const due = cycleMs ? Date.now() - (reEnables.at(-1) ?? from) >= cycleMs : Date.now() - last >= 10_000 && Date.now() - (reEnables.at(-1) ?? 0) >= 10_000;
      if (!due || Date.now() - from >= ms) continue;
      reEnables.push(Date.now());
      // After the ~25 s cut the Band 10 refuses every DvLite command (7f = 0x186A4); `cycleMs` tries to cycle before it.
      await link.send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'DISABLE'), sliced: true });
      await new Promise((resolve) => setTimeout(resolve, 500));
      await link.send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'ENABLE'), sliced: true });
    }
  } finally {
    await link
      .send({ serviceId: DVLITE_SERVICE_ID, commandId: DVLITE_CONTROL_ID, tlv: dvLiteControl(ACCELEROMETER, seq++, 'DISABLE'), sliced: true })
      .catch((e: unknown) => log(`Acelerómetro: DISABLE sin enviar (${errorText(e)})`, { error: true }));
    off = true;
    await new Promise((resolve) => setTimeout(resolve, 5000));
    stop();
    answers.stop();
  }
  const samples = pushes.reduce((n, p) => n + Math.floor(p.xyz.length / 3), 0);
  const span = pushes.length > 1 ? (pushes.at(-1)!.epoch - pushes[0].epoch) / 1000 : 0;
  const windows = Array.from({ length: Math.ceil(ms / 10_000) }, (_, i) => {
    const xyz = pushes.filter((p) => Math.floor((p.at - from) / 10_000) === i).flatMap((p) => p.xyz);
    if (xyz.length < 3) return `${i * 10}–${i * 10 + 10} s: sin muestras`;
    const mean = [0, 1, 2].map((axis) => (xyz.filter((_, j) => j % 3 === axis).reduce((a, b) => a + b, 0) / (xyz.length / 3)) * BAND9_ACC_SCALE);
    const dominant = 'xyz'[mean.reduce((best, v, j) => (Math.abs(v) > Math.abs(mean[best]) ? j : best), 0)];
    return `${i * 10}–${i * 10 + 10} s: x ${mean[0].toFixed(2)} y ${mean[1].toFixed(2)} z ${mean[2].toFixed(2)} m/s², |a| ${Math.hypot(...mean).toFixed(2)}, eje ${dominant}`;
  });
  log(`Acelerómetro: ${pushes.length} paquetes, ${samples} muestras; ${span ? `${(samples / span).toFixed(1)} Hz según el reloj de la pulsera` : 'sin frecuencia'}; ${afterOff} paquetes después del DISABLE`, {
    detail: [
      ...windows,
      `reactivaciones: ${reEnables.length ? reEnables.map((t) => `${Math.round((t - from) / 1000)} s`).join(', ') : 'ninguna'}`,
      `huecos de más de 1 s: ${
        pushes
          .slice(1)
          .map((p, i) => ({ at: Math.round((pushes[i].at - from) / 1000), gap: (p.epoch - pushes[i].epoch) / 1000 }))
          .filter((g) => g.gap > 1)
          .map((g) => `${g.gap.toFixed(1)} s a los ${g.at} s`)
          .join(', ') || 'ninguno'
      }`,
      `contador: ${pushes[0]?.counter ?? '—'} a ${pushes.at(-1)?.counter ?? '—'}`,
      `último paquete a los ${pushes.length ? Math.round((pushes.at(-1)!.at - from) / 1000) : '—'} s; largos: ${[...new Set(pushes.map((p) => p.length))].join(', ') || '—'} B`,
      ...raw.map((r) => `crudo ${r}`),
      `respuestas de 0x30: ${replies.length ? replies.slice(0, 14).join(' · ') : 'ninguna'}`,
    ],
    error: pushes.length === 0,
  });
  return { packets: pushes.length, firstEpoch: pushes[0]?.epoch, lastEpoch: pushes.at(-1)?.epoch };
}
