// The forecast for the band (change band-weather): Open-Meteo's answer turned into what sendWeather takes.
// Data by Open-Meteo.com, CC BY 4.0: the app shows the credit in Settings.

import type { WeatherReport } from '@fit-tracker/protocols/huawei';

export const WEATHER_INTERVAL_MS = 30 * 60_000;

/** Two decimals, about 1 km: Open-Meteo snaps to its model grid anyway, so nothing is lost. */
export const roundCoordinate = (value: number) => Math.round(value * 100) / 100;

export function openMeteoUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    latitude: roundCoordinate(latitude).toFixed(2),
    longitude: roundCoordinate(longitude).toFixed(2),
    current: 'temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,uv_index',
    hourly: 'temperature_2m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
    timezone: 'UTC',
    timeformat: 'unixtime',
    forecast_days: '8',
    forecast_hours: '24',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

type Series = Record<string, (number | null)[] | undefined>;
interface OpenMeteoAnswer {
  current?: Record<string, number | null | undefined>;
  hourly?: Series;
  daily?: Series;
}

const num = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

/** Undefined when the answer lacks what the band needs (current code and temperature, today's range). */
export function parseOpenMeteo(answer: unknown): WeatherReport | undefined {
  const { current, hourly = {}, daily = {} } = (answer ?? {}) as OpenMeteoAnswer;
  const observedAt = num(current?.time);
  const wmoCode = num(current?.weather_code);
  const temperature = num(current?.temperature_2m);
  const high = num(daily.temperature_2m_max?.[0]);
  const low = num(daily.temperature_2m_min?.[0]);
  if (observedAt === undefined || wmoCode === undefined || temperature === undefined || high === undefined || low === undefined) return undefined;

  const hours = (hourly.time ?? []).flatMap((time, i) => {
    const code = num(hourly.weather_code?.[i]);
    const temp = num(hourly.temperature_2m?.[i]);
    // A missing hour is left out, never sent as 0.
    return num(time) === undefined || code === undefined || temp === undefined
      ? []
      : [{ time: time!, wmoCode: code, isDay: hourly.is_day?.[i] !== 0, temperature: temp }];
  });
  const days = (daily.time ?? []).flatMap((_, i) => {
    const code = num(daily.weather_code?.[i]);
    const max = num(daily.temperature_2m_max?.[i]);
    const min = num(daily.temperature_2m_min?.[i]);
    return code === undefined || max === undefined || min === undefined
      ? []
      : [{ wmoCode: code, high: max, low: min, sunrise: num(daily.sunrise?.[i]), sunset: num(daily.sunset?.[i]) }];
  });
  return {
    observedAt,
    current: {
      wmoCode,
      isDay: current?.is_day !== 0,
      temperature,
      low,
      high,
      windSpeedKmh: num(current?.wind_speed_10m),
      windDirection: num(current?.wind_direction_10m),
      uvIndex: num(current?.uv_index),
    },
    hourly: hours,
    daily: days,
  };
}

/** Due when never sent or 30 min have passed since the last good send. */
export const weatherDue = (lastPushAt: number | undefined, now: number) => lastPushAt === undefined || now - lastPushAt >= WEATHER_INTERVAL_MS;
