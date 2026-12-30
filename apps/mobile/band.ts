// Session and reading of the band, and what the phone keeps about it (battery, automatic measurements, goals). No
// connection state: that is bandLink.ts, and the experiments that write to the band are bandLab.ts. Imports neither.

import {
  HuaweiLink,
  DATA_SYNC_CONFIG_ID,
  DATA_SYNC_SERVICE_ID,
  GOAL_CONFIG_IDS,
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
import { errorText, getCursor, readableError, readBand, readWorkoutTotals, saveStressEntries, saveWorkouts, upsertDevice, workoutsToNotify, type BandReading } from '@fit-tracker/storage';
import type { GoalChange } from '@fit-tracker/algorithms';
import { workoutDuration, workoutName } from '@fit-tracker/contracts';
import { PermissionsAndroid, Platform } from 'react-native';

import { localDeviceId, openLocalDatabase, readSetting, writeSetting } from './localDatabase';
import { log } from './log';
import { pushWeather } from './weather';
import { exportHealth } from './healthExport';
import { setDevicePaired, storedSession } from './api';
import { HuaweiBle, nativeCipher, nativeHashes, nativeRandomBytes, secureStore } from './modules/huawei-ble';
import { DAY_KINDS, storedDevice } from './syncDay';

const DEVICE_UUID_KEY = 'huawei.deviceUuid';
export const authTokenKey = (address: string) => `huawei.authToken.${address}`;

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
    const { workouts, skipped } = await readWorkoutTotals(
      async (number) => parseWorkoutTotals(await ask(WORKOUT_TOTALS_ID, workoutTotalsRequest(number))),
      numbers.map((w) => w.number),
    );
    for (const { number, failure } of skipped) log(`Entrenamiento ${number} sin leer: ${errorText(failure)}`);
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
  // Oldest first, so the stored end only moves forward.
  const fresh = workoutsToNotify(workouts, (await readSetting<number>(NOTIFIED_KEY)) ?? 0, now);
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

export const bandDevice = async () => storedDevice(await openLocalDatabase(DAY_KINDS.band.database));

/** The band this phone can read: stored and with its session key. Unpaired = the key was deleted. */
export async function pairedBand(): Promise<{ id: string; address: string } | undefined> {
  const device = await bandDevice();
  return device && (await secureStore.get(authTokenKey(device.address))) ? device : undefined;
}

/**
 * Best effort: the API shows the band as unpaired (or paired again). Without an account or a connection it is only
 * logged; the band works the same.
 */
export async function reportPairing(paired: boolean): Promise<void> {
  // ponytail: not retried; a queued PATCH if the web must always match while offline.
  const [session, device] = await Promise.all([storedSession(), bandDevice()]);
  if (!session || session.synthetic || !device) return;
  await setDevicePaired(session, device.id, paired).then(
    () => log(`La API sabe que la pulsera está ${paired ? 'vinculada' : 'desvinculada'}`),
    (failure: unknown) => log(`La API no se enteró de que la pulsera está ${paired ? 'vinculada' : 'desvinculada'}: ${errorText(failure)}`),
  );
}

export async function readOnLink(link: HuaweiLink, address: string, caps: Capabilities, weather: WeatherReport | undefined): Promise<BandReading> {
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

export const AUTOMATIC_KEY = 'band.automatic';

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

export const setupNow = (link: HuaweiLink, caps: Capabilities, deviceName = 'HUAWEI Band 10') =>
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
export function answerBandRequests(link: HuaweiLink, onWeatherRequest?: () => void) {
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

export type StressOutcome = 'activated' | 'skipped' | 'lowSignal' | 'unsupported';

export const hex = (n: number) => n.toString(16).padStart(2, '0');
export const describe = (tlv: Tlv) => tlv.map((e) => `${hex(e.tag)}:${Array.from(e.value, hex).join('')}`).join(' ');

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

export async function saveGoals(goals: Goal[]): Promise<void> {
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

export const emotionCapable = (caps: Capabilities) =>
  hasExpandCapability(caps.expandCapabilities, EMOTION_CAPABILITY_BIT) && hasExpandCapability(caps.expandCapabilities, DATA_SYNC_CONFIG_CAPABILITY_BIT);
export const answer = (a?: boolean) => (a === undefined ? 'no enviado' : a ? 'respondió' : 'sin respuesta');
