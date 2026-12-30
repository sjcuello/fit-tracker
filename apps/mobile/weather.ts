// The weather on the band (change band-weather): the phone's approximate location, Open-Meteo, and a send every
// 30 min inside the band reading that already runs (background or "Actualizar"). Off until the person turns it on.

import type { Profile } from '@fit-tracker/contracts';
import { sendWeather, type Capabilities, type HuaweiLink, type WeatherReport, type WeatherStep } from '@fit-tracker/protocols/huawei';
import { openMeteoUrl, parseOpenMeteo, roundCoordinate, weatherDue } from '@fit-tracker/storage';
import * as Location from 'expo-location';

import { openLocalDatabase } from './localDatabase';
import { log } from './log';
import { DAY_KINDS } from './syncDay';

const ENABLED_KEY = 'weather.enabled';
const LOCATION_KEY = 'weather.location';
const LAST_PUSH_KEY = 'weather.lastPush';
const SOURCE = 'Open-Meteo';

export interface StoredLocation {
  latitude: number;
  longitude: number;
  /** Epoch milliseconds. */
  at: number;
}

export interface WeatherPush {
  /** Epoch milliseconds. */
  at: number;
  ok: boolean;
  detail: string;
}

const settings = () => openLocalDatabase(DAY_KINDS.band.database);
/** The account's profile, kept on the phone for the heart rate zones and the basal metabolism without a network. */
export const PROFILE_KEY = 'profile';
export async function readSetting<T>(key: string): Promise<T | undefined> {
  const [row] = await (await settings()).all<{ value: string }>('SELECT value FROM local_settings WHERE key = ?', [key]);
  return row && (JSON.parse(row.value) as T);
}
/** The profile of the account in session as last read, or undefined when never read (or cleared at a login). */
export const storedProfile = async () => (await readSetting<Profile | null>(PROFILE_KEY)) ?? undefined;
export async function writeSetting(key: string, value: unknown): Promise<void> {
  await (await settings()).run(
    'INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)],
  );
}

export const weatherEnabled = async () => (await readSetting<boolean>(ENABLED_KEY)) === true;
export const setWeatherEnabled = (on: boolean) => writeSetting(ENABLED_KEY, on);
export const storedLocation = () => readSetting<StoredLocation>(LOCATION_KEY);
export const lastWeatherPush = () => readSetting<WeatherPush>(LAST_PUSH_KEY);

/**
 * Only with the app open (no background location): on start and from "Actualizar ubicación". With ask=false it
 * never shows the permission prompt. Stored rounded to about 1 km.
 */
export async function refreshLocation(ask: boolean): Promise<StoredLocation | undefined> {
  const permission = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
  if (!permission.granted) return undefined;
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const location = { latitude: roundCoordinate(coords.latitude), longitude: roundCoordinate(coords.longitude), at: Date.now() };
  await writeSetting(LOCATION_KEY, location);
  return location;
}

/** Fetched before connecting to the band, so the connection is not held during the request. Undefined if off or not due. */
export async function weatherIfDue(): Promise<WeatherReport | undefined> {
  if (!(await weatherEnabled()) || !weatherDue((await lastWeatherPush())?.at, Date.now())) return undefined;
  return fetchWeather();
}

/** The forecast for the stored location; undefined (and logged) when it cannot be had. */
export async function fetchWeather(): Promise<WeatherReport | undefined> {
  const location = await storedLocation();
  if (!location) {
    log('Clima: falta la ubicación (abrí Pulsera → Clima en la pulsera)');
    return undefined;
  }
  try {
    const response = await fetch(openMeteoUrl(location.latitude, location.longitude));
    if (!response.ok) throw new Error(`Open-Meteo respondió ${response.status}`);
    const report = parseOpenMeteo(await response.json());
    if (!report) throw new Error('Open-Meteo no trajo el clima actual');
    return report;
  } catch (error) {
    // Nothing is written to the band: it keeps what it had. Tried again on the next run.
    log(`Clima sin consultar: ${error instanceof Error ? error.message : String(error)}`, { error: true });
    return undefined;
  }
}

const describe = (steps: WeatherStep[]) =>
  steps.map((s) => `${s.step} ${s.outcome}${s.status !== undefined ? ` (${s.status})` : ''}`).join(', ');

/** Writes the weather to the band; a good send moves the 30-minute clock. */
export async function pushWeather(link: HuaweiLink, caps: Capabilities, report: WeatherReport): Promise<WeatherPush> {
  const steps = await sendWeather(link, caps, report, SOURCE);
  const ok = steps.some((s) => s.step === 'current' && s.outcome === 'ok');
  const push = { at: Date.now(), ok, detail: describe(steps) };
  log(`Clima ${ok ? 'enviado' : 'no aceptado'}: ${push.detail}`, { error: !ok });
  if (ok) await writeSetting(LAST_PUSH_KEY, push);
  return push;
}
