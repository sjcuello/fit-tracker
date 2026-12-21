// Official weather alerts as phone notifications (change weather-alerts): SMN or INMET for the location the weather
// on the band already keeps, every 30 min inside the band reading that already runs. Nothing goes to our server.

import {
  ALERT_FEEDS,
  ALERT_INTERVAL_MS,
  alertKey,
  alertSources,
  alertsToNotify,
  capAlertAt,
  errorText,
  rssLinks,
  severityLabel,
  type AlertSource,
  type Notified,
  type WeatherAlert,
} from '@fit-tracker/storage';
import * as Notifications from 'expo-notifications';

import { log } from './log';
import { readSetting, storedLocation, weatherEnabled, writeSetting } from './weather';

const STATE_KEY = 'weather.alerts';
const CHANNEL = 'weather-alerts';

export interface AlertState {
  /** Epoch milliseconds of the last check, good or not. */
  checkedAt: number;
  /** Per service of this location: whether its feed answered on the last check. Empty: no service covers it. */
  sources: Partial<Record<AlertSource, boolean>>;
  /** Current alerts for the location; a service that failed keeps its last ones until they expire. */
  alerts: WeatherAlert[];
  notified: Notified;
  /** Per service, CAP link → its alert for `cacheLocation`, or null when it does not cover it. CAP files never change. */
  cache: Partial<Record<AlertSource, Cache>>;
  cacheLocation?: string;
}

type Cache = Record<string, WeatherAlert | null>;

export const alertState = () => readSetting<AlertState>(STATE_KEY);

// Alerts that arrive with the app open show as a banner too.
Notifications.setNotificationHandler({
  handleNotification: () => Promise.resolve({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** The channel has to exist before Android 13 shows the permission prompt. */
export async function allowAlertNotifications(ask: boolean): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Alertas meteorológicas',
    importance: Notifications.AndroidImportance.HIGH,
  });
  const current = await Notifications.getPermissionsAsync();
  return current.granted || (ask && (await Notifications.requestPermissionsAsync()).granted);
}

const until = (at: number) => new Date(at).toLocaleString('es-AR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
export const alertSummary = (alert: WeatherAlert) =>
  `Nivel ${severityLabel(alert.severity)}, ${alert.onset && alert.onset > Date.now() ? `desde el ${until(alert.onset)} ` : ''}hasta el ${until(alert.expires)} (${alert.source})`;

const fetchText = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${new URL(url).host} respondió ${response.status}`);
  return response.text();
};

/** The CAP links not yet seen, a few at a time; one that fails is retried on the next check. */
async function readNew(links: string[], source: AlertSource, point: [number, number], cache: Cache): Promise<number> {
  const pending = links.filter((link) => !(link in cache));
  let failed = 0;
  // ponytail: 6 at a time; the first SMN check reads ~280 small files, later ones only the new ones.
  for (let i = 0; i < pending.length; i += 6)
    await Promise.all(
      pending.slice(i, i + 6).map((link) =>
        fetchText(link).then(
          (xml) => void (cache[link] = capAlertAt(xml, source, point) ?? null),
          () => void failed++,
        ),
      ),
    );
  return failed;
}

/** Due every 30 min; `force` from "Buscar alertas". Never throws: a failure must not cost the band reading. */
export async function checkAlerts(force = false): Promise<AlertState | undefined> {
  try {
    const previous = await alertState();
    if (!force && previous && Date.now() - previous.checkedAt < ALERT_INTERVAL_MS) return previous;
    const location = await storedLocation();
    if (!(await weatherEnabled()) || !location) return previous;

    const point: [number, number] = [location.latitude, location.longitude];
    const where = point.join(',');
    const sameLocation = previous?.cacheLocation === where;
    const state: AlertState = { checkedAt: Date.now(), sources: {}, alerts: [], notified: previous?.notified ?? {}, cache: {}, cacheLocation: where };

    for (const source of alertSources(...point)) {
      try {
        const links = rssLinks(await fetchText(ALERT_FEEDS[source]));
        const known = (sameLocation && previous.cache[source]) || {};
        const failed = await readNew(links, source, point, known);
        // Only what the feed still lists: an item that left it is gone for good.
        const cache: Cache = Object.fromEntries(links.filter((link) => link in known).map((link) => [link, known[link]!]));
        state.cache[source] = cache;
        state.sources[source] = true;
        state.alerts.push(...links.flatMap((link) => cache[link] ?? []));
        if (failed) log(`Alertas ${source}: ${failed} de ${links.length} sin leer, se reintentan`, { error: true });
      } catch (failure) {
        // Unknown is not "no alerts": the last known ones stay until they expire.
        state.sources[source] = false;
        if (sameLocation) {
          state.alerts.push(...previous.alerts.filter((a) => a.source === source));
          state.cache[source] = previous.cache[source];
        }
        log(`Alertas ${source} no disponibles: ${errorText(failure)}`, { error: true });
      }
    }
    // SMN repeats one alert across several CAP files (one per zone): listed once.
    const unique = new Map(state.alerts.filter((a) => a.expires > state.checkedAt).map((a) => [`${alertKey(a)}|${a.severity}|${a.onset}|${a.expires}`, a]));
    state.alerts = [...unique.values()];

    // Without permission nothing counts as notified, so it is shown once it is allowed.
    if (await allowAlertNotifications(false)) {
      const { notify, notified } = alertsToNotify(state.alerts, state.notified, state.checkedAt);
      for (const alert of notify)
        await Notifications.scheduleNotificationAsync({
          content: { title: alert.headline, body: alertSummary(alert) },
          trigger: { channelId: CHANNEL },
        });
      state.notified = notified;
    }
    await writeSetting(STATE_KEY, state);
    log(`Alertas: ${state.alerts.length} vigente(s) en la ubicación`);
    return state;
  } catch (failure) {
    log(`Alertas sin consultar: ${errorText(failure)}`, { error: true });
    return undefined;
  }
}
