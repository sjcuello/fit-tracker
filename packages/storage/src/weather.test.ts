import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openMeteoUrl, parseOpenMeteo, weatherDue, WEATHER_INTERVAL_MS } from './weather.ts';

test('openMeteoUrl rounds the location to about 1 km and asks UTC unix times', () => {
  const url = new URL(openMeteoUrl(-31.41734, -64.18341));
  assert.equal(url.searchParams.get('latitude'), '-31.42');
  assert.equal(url.searchParams.get('longitude'), '-64.18');
  assert.equal(url.searchParams.get('timezone'), 'UTC');
  assert.equal(url.searchParams.get('timeformat'), 'unixtime');
});

test('parseOpenMeteo keeps absent values absent and drops incomplete rows', () => {
  const report = parseOpenMeteo({
    current: { time: 1000, temperature_2m: 24.3, weather_code: 3, is_day: 1, wind_speed_10m: 12, wind_direction_10m: 90, uv_index: null },
    hourly: { time: [1000, 4600], temperature_2m: [24, null], weather_code: [3, 61], is_day: [1, 0] },
    daily: { time: [0, 86400], weather_code: [3, 61], temperature_2m_max: [30, 25], temperature_2m_min: [18, null], sunrise: [500, 87000], sunset: [900, null] },
  });
  assert.ok(report);
  assert.equal(report.current.uvIndex, undefined);
  assert.equal(report.current.high, 30);
  assert.equal(report.current.low, 18);
  assert.deepEqual(report.hourly, [{ time: 1000, wmoCode: 3, isDay: true, temperature: 24 }]);
  assert.deepEqual(report.daily, [{ wmoCode: 3, high: 30, low: 18, sunrise: 500, sunset: 900 }]);
});

test('parseOpenMeteo gives up without the current weather', () => {
  assert.equal(parseOpenMeteo({ current: { time: 1000 } }), undefined);
  assert.equal(parseOpenMeteo(null), undefined);
});

test('weatherDue every 30 minutes', () => {
  assert.equal(weatherDue(undefined, 0), true);
  assert.equal(weatherDue(0, WEATHER_INTERVAL_MS - 1), false);
  assert.equal(weatherDue(0, WEATHER_INTERVAL_MS), true);
});
