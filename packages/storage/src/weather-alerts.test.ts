import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { alertSources, alertsToNotify, capAlertAt, insidePolygon, rssLinks, type WeatherAlert } from './weather-alerts.ts';

// Real public feeds of 2026-12-21, trimmed (INMET's municipality list cut); no location of ours in them.
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const CORDOBA: [number, number] = [-31.42, -64.18];

test('alertSources picks the service by country', () => {
  assert.deepEqual(alertSources(...CORDOBA), ['SMN']);
  assert.deepEqual(alertSources(-23.55, -46.63), ['INMET']); // São Paulo
  assert.deepEqual(alertSources(-27.37, -55.9), ['SMN', 'INMET']); // Posadas, on the border
  assert.deepEqual(alertSources(40.4, -3.7), []);
});

test('rssLinks reads the SMN feed', () => {
  const links = rssLinks(fixture('smn-rss.xml'));
  assert.equal(links.length, 3);
  assert.equal(links[0], 'https://ssl.smn.gob.ar/feeds/CAP/avisocortoplazo/2026_12_21_1125_cap_es.xml');
});

test('capAlertAt reads SMN (cap: prefix, entities) inside its polygon and nothing outside', () => {
  const xml = fixture('smn-cap.xml');
  const alert = capAlertAt(xml, 'SMN', [-33.12, -60.98]);
  assert.equal(alert?.event, 'Tormentas');
  assert.equal(alert?.severity, 'Moderate');
  assert.equal(alert?.expires, Date.parse('2026-12-21T14:59:59-03:00'));
  assert.equal(capAlertAt(xml, 'SMN', CORDOBA), undefined);

  const short = capAlertAt(fixture('smn-cap-short-term.xml'), 'SMN', [-35.02, -65.48]);
  assert.equal(short?.severity, 'Severe');
  assert.match(short?.headline ?? '', /^AVISO NARANJA/);
});

test('capAlertAt reads INMET (no prefix) and skips cancellations', () => {
  const xml = fixture('inmet-cap.xml');
  assert.equal(capAlertAt(xml, 'INMET', [-12.57, -60.44])?.event, 'Tempestade');
  assert.equal(capAlertAt(xml.replace('<msgType>Alert</msgType>', '<msgType>Cancel</msgType>'), 'INMET', [-12.57, -60.44]), undefined);
});

test('insidePolygon on a square', () => {
  const square: [number, number][] = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]];
  assert.equal(insidePolygon([0.5, 0.5], square), true);
  assert.equal(insidePolygon([1.5, 0.5], square), false);
});

test('alertsToNotify: once per event, again only when severity goes up, never expired', () => {
  const now = Date.parse('2026-12-21T12:00:00Z');
  const alert = (severity: WeatherAlert['severity'], id: string = severity, expires = now + 3_600_000): WeatherAlert =>
    ({ source: 'SMN', id, event: 'Tormentas', headline: 'Tormentas', severity, expires });

  const first = alertsToNotify([alert('Moderate')], {}, now);
  assert.equal(first.notify.length, 1);
  assert.equal(alertsToNotify([alert('Moderate', 'update')], first.notified, now).notify.length, 0);
  assert.equal(alertsToNotify([alert('Minor')], first.notified, now).notify.length, 0);
  assert.equal(alertsToNotify([alert('Severe')], first.notified, now).notify.length, 1);
  assert.equal(alertsToNotify([alert('Severe', 'old', now - 1)], {}, now).notify.length, 0);
  // Once the notified one expired, the same event is news again.
  assert.equal(alertsToNotify([alert('Moderate', 'later', now + 9_000_000)], first.notified, now + 3_600_001).notify.length, 1);
});
