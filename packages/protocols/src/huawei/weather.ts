// SPDX-License-Identifier: AGPL-3.0-or-later
// Weather push, ported from Gadgetbridge devices/huawei/packets/Weather.java,
// service/devices/huawei/HuaweiWeatherManager.java, requests/SendWeather*.java, model/WeatherSpec.kt (Beaufort)
// and devices/huawei/HuaweiState.java @ b7bbf2c3b. See ./index.ts for attribution.
// The WMO (Open-Meteo) to Huawei icon table is our own, built from the WMO 4677 code list and GB's icon enum.

import { supportsCommand, hasExpandCapability, type Capabilities } from './capabilities.ts';
import { HuaweiCodecError } from './errors.ts';
import type { FileLink } from './file-download.ts';
import { getUint, tlvValue, type Tlv, type TlvEntry } from './tlv.ts';

export const WEATHER_SERVICE_ID = 0x0f;
const CURRENT_ID = 0x01;
const SUPPORT_ID = 0x02;
const UNIT_ID = 0x05;
const EXTENDED_SUPPORT_ID = 0x06;
const FORECAST_ID = 0x08;
const START_ID = 0x09;
const SUN_MOON_SUPPORT_ID = 0x0a;
/** Expand capability bit HuaweiState.supportsWeatherUvIndex (extended hourly, bit 0xC0, is not used). */
export const WEATHER_UV_CAPABILITY_BIT = 0x2f;
const OK = 100_000;
const ALREADY_STARTED = 100_003;
const TIMEOUT_MS = 8000;
const DAY = 86_400;

export interface WeatherReport {
  /** Unix seconds (UTC) of the observation. */
  observedAt: number;
  location?: string;
  current: {
    wmoCode: number;
    isDay: boolean;
    temperature: number;
    low: number;
    high: number;
    windSpeedKmh?: number;
    windDirection?: number;
    uvIndex?: number;
  };
  /** Next hours, up to 24 used. */
  hourly: { time: number; wmoCode: number; isDay: boolean; temperature: number }[];
  /** [0] = today, up to 8 used. Unix seconds. */
  daily: { wmoCode: number; high: number; low: number; sunrise?: number; sunset?: number }[];
}

/** Huawei icon bytes (Weather.iconToByte). 0x63 is GB's UNKNOWN: anything higher breaks the current weather. */
const ICON = {
  sunny: 0x00,
  cloudy: 0x01,
  overcast: 0x02,
  showers: 0x03,
  thunderstorms: 0x04,
  thunderAndHail: 0x05,
  lightRain: 0x07,
  rain: 0x08,
  heavyRain: 0x09,
  lightSnow: 0x0e,
  snow: 0x0f,
  heavySnow: 0x10,
  fog: 0x12,
  freezingRain: 0x13,
  unknown: 0x63,
} as const;

/** WMO weather interpretation codes as Open-Meteo returns them. */
const WMO_ICON: ReadonlyMap<number, number> = new Map([
  [0, ICON.sunny],
  [1, ICON.cloudy], // mainly clear ~ OWM 801 "few clouds", which GB shows as cloudy
  [2, ICON.cloudy],
  [3, ICON.overcast],
  [45, ICON.fog],
  [48, ICON.fog],
  [51, ICON.lightRain],
  [53, ICON.lightRain],
  [55, ICON.lightRain],
  [56, ICON.freezingRain],
  [57, ICON.freezingRain],
  [61, ICON.lightRain],
  [63, ICON.rain],
  [65, ICON.heavyRain],
  [66, ICON.freezingRain],
  [67, ICON.freezingRain],
  [71, ICON.lightSnow],
  [73, ICON.snow],
  [75, ICON.heavySnow],
  [77, ICON.lightSnow],
  [80, ICON.showers],
  [81, ICON.showers],
  [82, ICON.heavyRain],
  [85, ICON.lightSnow],
  [86, ICON.heavySnow],
  [95, ICON.thunderstorms],
  [96, ICON.thunderAndHail],
  [99, ICON.thunderAndHail],
]);

/**
 * Huawei icon byte for a WMO code; unknown codes go as 0x63, never as a guessed condition.
 * GB's icon enum has no night variants, so isDay does not change the byte today.
 */
export function huaweiIcon(wmoCode: number, _isDay: boolean): number {
  return WMO_ICON.get(wmoCode) ?? ICON.unknown;
}

/** Lower bounds (km/h) of Beaufort 1–12, as WeatherSpec.toBeaufort. */
const BEAUFORT_KMH = [2, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];

export const beaufort = (kmh: number): number => BEAUFORT_KMH.filter((bound) => bound < kmh).length;

/** Weather.convertWindDirection: 0 none, 1 NE … 7 NW, 8 N. */
export function windDirectionCode(degrees: number): number {
  if (degrees < 0 || degrees > 360) return 0;
  const value = Math.floor(degrees / 45 + 0.5) % 8;
  return value === 0 ? 8 : value;
}

/** What the band accepts, from the 0x02/0x06/0x0A replies and the expand capability bits. */
export interface WeatherSettings {
  wind: boolean;
  temperature: boolean;
  locationName: boolean;
  currentTemperature: boolean;
  unit: boolean;
  time: boolean;
  source: boolean;
  icon: boolean;
  sunRiseSet: boolean;
  uvIndex: boolean;
}

export const emptyWeatherSettings = (): WeatherSettings => ({
  wind: false,
  temperature: false,
  locationName: false,
  currentTemperature: false,
  unit: false,
  time: false,
  source: false,
  icon: false,
  sunRiseSet: false,
  uvIndex: false,
});

export const weatherStartRequest = (): Tlv => [{ tag: 0x01, value: tlvValue.u8(0x03) }];
/** 0 = Celsius. */
export const weatherUnitRequest = (): Tlv => [{ tag: 0x01, value: tlvValue.u8(0) }];
/** Body of the 0x02, 0x06 and 0x0A support queries. */
export const weatherSupportQuery = (): Tlv => [{ tag: 0x01, value: new Uint8Array(0) }];

/** 0x02 reply bitmap: wind 0x02, temperature range 0x08, location 0x10, current temperature 0x20, unit 0x40. */
export function parseWeatherSupport(tlv: Tlv): Pick<WeatherSettings, 'wind' | 'temperature' | 'locationName' | 'currentTemperature' | 'unit'> | undefined {
  const bits = getUint(tlv, 0x01);
  if (bits === undefined) return undefined;
  return {
    wind: (bits & 0x02) !== 0,
    temperature: (bits & 0x08) !== 0,
    locationName: (bits & 0x10) !== 0,
    currentTemperature: (bits & 0x20) !== 0,
    unit: (bits & 0x40) !== 0,
  };
}

/** 0x06 reply bitmap: time 0x01, source 0x02, icon 0x04. */
export function parseWeatherExtendedSupport(tlv: Tlv): Pick<WeatherSettings, 'time' | 'source' | 'icon'> | undefined {
  const bits = getUint(tlv, 0x01);
  if (bits === undefined) return undefined;
  return { time: (bits & 0x01) !== 0, source: (bits & 0x02) !== 0, icon: (bits & 0x04) !== 0 };
}

/** 0x0A reply bitmap: sunrise/sunset 0x01 (moon phase 0x02 is not used). */
export function parseWeatherSunMoonSupport(tlv: Tlv): Pick<WeatherSettings, 'sunRiseSet'> | undefined {
  const bits = getUint(tlv, 0x01);
  return bits === undefined ? undefined : { sunRiseSet: (bits & 0x01) !== 0 };
}

const temperature = (celsius: number): Uint8Array => tlvValue.u8(Math.round(celsius));

/** 0x01, as Weather.CurrentWeatherRequest; absent values and unsupported fields are left out. */
export function currentWeatherRequest(report: WeatherReport, settings: WeatherSettings, source: string): Tlv {
  const { current } = report;
  const tlv: TlvEntry[] = [];
  const inner: TlvEntry[] = [];
  if (settings.icon) inner.push({ tag: 0x02, value: tlvValue.u8(huaweiIcon(current.wmoCode, current.isDay)) });
  if (settings.wind && current.windSpeedKmh !== undefined) {
    const direction = current.windDirection === undefined ? 0 : windDirectionCode(current.windDirection);
    inner.push({ tag: 0x03, value: tlvValue.u16((direction << 8) | beaufort(current.windSpeedKmh)) });
  }
  if (inner.length > 0) tlv.push({ tag: 0x81, value: tlvValue.nested(inner) });
  if (settings.temperature) {
    tlv.push({
      tag: 0x85,
      value: tlvValue.nested([
        { tag: 0x06, value: temperature(current.low) },
        { tag: 0x07, value: temperature(current.high) },
      ]),
    });
  }
  if (report.location !== undefined && settings.locationName) tlv.push({ tag: 0x08, value: tlvValue.string(report.location) });
  if (settings.currentTemperature) tlv.push({ tag: 0x09, value: temperature(current.temperature) });
  if (settings.unit) tlv.push({ tag: 0x0a, value: tlvValue.u8(0) });
  if (settings.time) tlv.push({ tag: 0x0c, value: tlvValue.u32(report.observedAt) });
  if (settings.source) tlv.push({ tag: 0x0e, value: tlvValue.string(source) });
  if (current.uvIndex !== undefined && settings.uvIndex) tlv.push({ tag: 0x0f, value: tlvValue.u8(Math.round(current.uvIndex)) });
  // Extended hourly fields (0x10 humidity, 0x11 wind, 0x12 feels-like) are never sent: the Band 10 lacks bit 0xC0.
  return tlv;
}

/**
 * HuaweiWeatherManager.fixupWeather: the band shows no weather at all when a sun time falls outside its row's
 * UTC day, so such a time is dropped. Row n covers (dayStart + n·86400, dayStart + (n+1)·86400], dayStart being
 * the UTC midnight of observedAt (GB uses the phone's UTC today, the same day when the report is fresh).
 * In Córdoba (UTC−3) a summer sunset around 20:45 local is 23:45 UTC and is kept; one after 21:00 local lands
 * after 00:00 UTC, outside the row, and that row goes without sunset.
 */
export function sunTimeInRow(time: number | undefined, observedAt: number, row: number): number | undefined {
  if (time === undefined) return undefined;
  const start = Math.floor(observedAt / DAY) * DAY + row * DAY;
  return time <= start || time > start + DAY ? undefined : time;
}

/** 0x08, as Weather.WeatherForecastData.Request: 24 hours and 8 days at most. */
export function weatherForecastRequest(report: WeatherReport, settings: WeatherSettings): Tlv {
  const tlv: TlvEntry[] = [];
  const hours = report.hourly.slice(0, 24).map((hour): TlvEntry => {
    const entry: TlvEntry[] = [{ tag: 0x03, value: tlvValue.u32(hour.time) }];
    if (settings.icon) entry.push({ tag: 0x04, value: tlvValue.u8(huaweiIcon(hour.wmoCode, hour.isDay)) });
    if (settings.temperature || settings.currentTemperature) entry.push({ tag: 0x05, value: temperature(hour.temperature) });
    return { tag: 0x82, value: tlvValue.nested(entry) };
  });
  if (hours.length > 0) tlv.push({ tag: 0x81, value: tlvValue.nested(hours) });
  const days = report.daily.slice(0, 8).map((day, n): TlvEntry => {
    // GB/Huawhoop: today carries the observation time and the next rows observedAt + 86400·n.
    const entry: TlvEntry[] = [{ tag: 0x12, value: tlvValue.u32(report.observedAt + DAY * n) }];
    if (settings.icon) entry.push({ tag: 0x13, value: tlvValue.u8(huaweiIcon(day.wmoCode, true)) });
    if (settings.temperature) entry.push({ tag: 0x14, value: temperature(day.high) }, { tag: 0x15, value: temperature(day.low) });
    if (settings.sunRiseSet) {
      const sunrise = sunTimeInRow(day.sunrise, report.observedAt, n);
      const sunset = sunTimeInRow(day.sunset, report.observedAt, n);
      if (sunrise !== undefined) entry.push({ tag: 0x16, value: tlvValue.u32(sunrise) });
      if (sunset !== undefined) entry.push({ tag: 0x17, value: tlvValue.u32(sunset) });
    }
    return { tag: 0x91, value: tlvValue.nested(entry) };
  });
  if (days.length > 0) tlv.push({ tag: 0x90, value: tlvValue.nested(days) });
  return tlv;
}

export interface WeatherStep {
  step: string;
  outcome: 'ok' | 'rejected' | 'skipped' | 'no-reply';
  status?: number;
}

type Exchange = Pick<FileLink, 'exchange'>;

async function exchangeStep(link: Exchange, step: string, commandId: number, tlv: Tlv, okStatuses = [OK]): Promise<WeatherStep & { reply?: Tlv }> {
  try {
    const reply = await link.exchange({ serviceId: WEATHER_SERVICE_ID, commandId, tlv, sliced: true, timeoutMs: TIMEOUT_MS });
    const status = getUint(reply, 0x7f);
    if (status === undefined) return { step, outcome: 'ok', reply };
    return { step, outcome: okStatuses.includes(status) ? 'ok' : 'rejected', status, reply };
  } catch (error) {
    if (error instanceof HuaweiCodecError && error.code === 'TIMEOUT') return { step, outcome: 'no-reply' };
    throw error;
  }
}

/**
 * Runs GB's sequence: start 0x09, unit 0x05 (°C), support 0x02, ext support 0x06 (if declared), sun/moon 0x0A
 * (if declared), current 0x01, forecast 0x08. No GPS (0x18/0x07). Only sends fields the support replies allow;
 * respects expand bits (UV bit 0x2F; extended hourly fields are never sent). Stops if start does not answer OK
 * (GB's chain also fails when its 0x7f is missing) or the support query gives no bitmap. Nothing is sent when
 * the band does not declare 0x0F/0x01 (HuaweiState.supportsWeather).
 */
export async function sendWeather(
  link: Exchange,
  caps: Pick<Capabilities, 'commands' | 'expandCapabilities'>,
  report: WeatherReport,
  source: string,
): Promise<WeatherStep[]> {
  const declared = (commandId: number) => supportsCommand(caps, WEATHER_SERVICE_ID, commandId);
  if (!declared(CURRENT_ID)) return [{ step: 'current', outcome: 'skipped' }];
  const steps: WeatherStep[] = [];
  const run = async (step: string, commandId: number, tlv: Tlv, okStatuses?: number[]) => {
    const { reply, ...result } = await exchangeStep(link, step, commandId, tlv, okStatuses);
    steps.push(result);
    return result.outcome === 'ok' ? reply : undefined;
  };
  const skip = (step: string) => steps.push({ step, outcome: 'skipped' });

  // 0x09 and 0x02 are not in GB's command table, so they are never gated.
  const start = await run('start', START_ID, weatherStartRequest(), [OK, ALREADY_STARTED]);
  if (start && getUint(start, 0x7f) === undefined) steps[0]!.outcome = 'rejected';
  if (steps[0]!.outcome !== 'ok') return steps;

  if (declared(UNIT_ID)) await run('unit', UNIT_ID, weatherUnitRequest());
  else skip('unit');

  const support = await run('support', SUPPORT_ID, weatherSupportQuery());
  const basic = support && parseWeatherSupport(support);
  if (!basic) {
    if (support) steps[steps.length - 1]!.outcome = 'rejected';
    return steps;
  }
  const settings: WeatherSettings = {
    ...emptyWeatherSettings(),
    ...basic,
    uvIndex: hasExpandCapability(caps.expandCapabilities, WEATHER_UV_CAPABILITY_BIT),
  };

  if (declared(EXTENDED_SUPPORT_ID)) {
    const reply = await run('extended-support', EXTENDED_SUPPORT_ID, weatherSupportQuery());
    Object.assign(settings, reply && parseWeatherExtendedSupport(reply));
  } else skip('extended-support');

  if (declared(SUN_MOON_SUPPORT_ID)) {
    const reply = await run('sun-moon-support', SUN_MOON_SUPPORT_ID, weatherSupportQuery());
    Object.assign(settings, reply && parseWeatherSunMoonSupport(reply));
  } else skip('sun-moon-support');

  await run('current', CURRENT_ID, currentWeatherRequest(report, settings, source));

  if (declared(FORECAST_ID)) await run('forecast', FORECAST_ID, weatherForecastRequest(report, settings));
  else skip('forecast');
  return steps;
}
