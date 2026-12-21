// Official weather alerts (change weather-alerts): SMN for Argentina, INMET for Brazil. Both publish an RSS whose
// items link one CAP 1.2 document each; an alert applies when the location falls inside one of its polygons.
// SMN data: CC BY 4.0. INMET: reusable citing the source. The app shows both credits in Settings.

export type AlertSource = 'SMN' | 'INMET';

export const ALERT_FEEDS: Record<AlertSource, string> = {
  SMN: 'https://ssl.smn.gob.ar/CAP/AR.php',
  INMET: 'https://apiprevmet3.inmet.gov.br/avisos/rss',
};

export const ALERT_INTERVAL_MS = 30 * 60_000;

const SEVERITIES = ['Unknown', 'Minor', 'Moderate', 'Severe', 'Extreme'] as const;
export type Severity = (typeof SEVERITIES)[number];
export const severityRank = (severity: Severity) => SEVERITIES.indexOf(severity);

export interface WeatherAlert {
  source: AlertSource;
  id: string;
  event: string;
  headline: string;
  severity: Severity;
  /** Epoch milliseconds. */
  expires: number;
  onset?: number;
}

// ponytail: rough country boxes (Brazil as three, so its west edge does not swallow Argentina); the border strips
// (Misiones, Corrientes, Entre Ríos) ask both services. A border map if it misfires.
type Box = [south: number, north: number, west: number, east: number];
const BOXES: Record<AlertSource, Box[]> = {
  SMN: [[-55.2, -21.7, -73.6, -53.5]],
  INMET: [
    [-11, 5.3, -74, -34.7],
    [-22, -11, -62, -34.7],
    [-33.8, -22, -58, -34.7],
  ],
};

/** The feeds that can cover a point; empty outside Argentina and Brazil. */
export const alertSources = (latitude: number, longitude: number): AlertSource[] =>
  (Object.keys(BOXES) as AlertSource[]).filter((source) =>
    BOXES[source].some(([south, north, west, east]) => latitude >= south && latitude <= north && longitude >= west && longitude <= east),
  );

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (text: string) =>
  text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&(\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
    .trim();

// ponytail: a regex reader for the few tags we use (SMN writes `cap:`, INMET no prefix). A real XML parser if a feed changes shape.
const tags = (xml: string, name: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${name}>`, 'g'))].map((m) => decode(m[1]!));
const tag = (xml: string, name: string) => tags(xml, name)[0];

/** The CAP links of an RSS feed, in order. */
export const rssLinks = (xml: string) => tags(xml, 'item').flatMap((item) => tag(item, 'link') ?? []);

type Point = [latitude: number, longitude: number];

/** Ray casting; CAP polygons are "lat,lon lat,lon ...", closed. */
export function insidePolygon([latitude, longitude]: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i]!;
    const [yj, xj] = polygon[j]!;
    if (yi > latitude !== yj > latitude && longitude < ((xj - xi) * (latitude - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const polygon = (text: string): Point[] =>
  text.split(/\s+/).flatMap((pair) => {
    const [lat, lon] = pair.split(',').map(Number);
    return Number.isFinite(lat) && Number.isFinite(lon) ? [[lat!, lon!] as Point] : [];
  });

const time = (text: string | undefined) => {
  const at = text === undefined ? NaN : Date.parse(text);
  return Number.isNaN(at) ? undefined : at;
};

/**
 * The alert of one CAP document when it covers the point; undefined when it does not, is a cancellation or
 * cannot be read. Expiry is checked later, against the clock of each check.
 */
export function capAlertAt(xml: string, source: AlertSource, point: Point): WeatherAlert | undefined {
  const info = tag(xml, 'info');
  const id = tag(xml, 'identifier');
  const expires = time(info && tag(info, 'expires'));
  if (!info || !id || expires === undefined || tag(xml, 'msgType') === 'Cancel') return undefined;
  if (!tags(info, 'polygon').some((p) => insidePolygon(point, polygon(p)))) return undefined;
  const event = tag(info, 'event') ?? '';
  const severity = tag(info, 'severity');
  return {
    source,
    id,
    event,
    headline: tag(info, 'headline') || event,
    severity: SEVERITIES.includes(severity as Severity) ? (severity as Severity) : 'Unknown',
    expires,
    onset: time(tag(info, 'onset')),
  };
}

/** Same event from the same service: an update is not a new alert. */
export const alertKey = (alert: WeatherAlert) => `${alert.source}|${alert.event.toLowerCase()}`;

/** The highest severity already notified per key, kept until it expires. */
export type Notified = Record<string, { severity: Severity; expires: number }>;

/**
 * Which current alerts get a notification: a key never notified (or whose last one expired), or one whose severity
 * went up. Returns them with the updated record, expired keys dropped.
 */
export function alertsToNotify(alerts: WeatherAlert[], notified: Notified, now: number): { notify: WeatherAlert[]; notified: Notified } {
  const next: Notified = Object.fromEntries(Object.entries(notified).filter(([, n]) => n.expires > now));
  const notify: WeatherAlert[] = [];
  for (const alert of alerts.filter((a) => a.expires > now).sort((a, b) => severityRank(b.severity) - severityRank(a.severity))) {
    const key = alertKey(alert);
    const known = next[key];
    if (!known || severityRank(alert.severity) > severityRank(known.severity)) notify.push(alert);
    if (!known || severityRank(alert.severity) >= severityRank(known.severity))
      next[key] = { severity: alert.severity, expires: Math.max(alert.expires, known?.expires ?? 0) };
  }
  return { notify, notified: next };
}

const LEVELS: Record<Severity, string> = { Unknown: 'sin nivel', Minor: 'leve', Moderate: 'moderado', Severe: 'grave', Extreme: 'extremo' };
export const severityLabel = (severity: Severity) => LEVELS[severity];
