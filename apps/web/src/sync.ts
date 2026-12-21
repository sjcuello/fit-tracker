import type { Device, SyncStatus } from '@fit-tracker/contracts';

import { HOUR, localDateTime } from './day.ts';
import { deviceLabel } from './devices.ts';

/** The phone uploads every 2 h when the OS lets it; three missed rounds deserve a look. */
export const LATE_AFTER = 6 * HOUR;

/** How each source is named in the page. */
export const SOURCES = {
  huawei_history: 'Medido por la pulsera',
  simulator: 'Simulado',
} as const;

export interface SyncLine {
  deviceId: string;
  name: string;
  upload: string;
  late: boolean;
  sources: string[];
}

/** What the server received per band, in words. What never arrived says so, never a 0. */
export function syncLines(
  status: SyncStatus,
  devices: readonly Device[],
  timeZone: string,
  now: number,
): SyncLine[] {
  const when = (at?: string) =>
    at === undefined ? 'sin datos' : localDateTime(Date.parse(at), timeZone);
  return status.devices.map(d => {
    const device = devices.find(x => x.id === d.deviceId);
    const last = d.lastBatch && Date.parse(d.lastBatch.committedAt);
    return {
      deviceId: d.deviceId,
      // A band added after the page loaded is not in the session's list yet.
      name: device ? deviceLabel(device, devices, timeZone) : 'Otra pulsera',
      upload:
        last === undefined
          ? 'Todavía no subió datos.'
          : `Última subida: ${when(d.lastBatch!.committedAt)} (${d.batches} ${d.batches === 1 ? 'lote recibido' : 'lotes recibidos'}).`,
      late: last !== undefined && now - last > LATE_AFTER,
      sources: d.sources.map(
        s =>
          `${SOURCES[s.source]}: último minuto ${when(s.lastMinuteAt)}; fin de la última noche ${when(s.lastNightEndAt)}.`,
      ),
    };
  });
}
