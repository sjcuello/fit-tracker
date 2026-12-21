import type { Device } from '@fit-tracker/contracts';

import { localDateTime } from './day.ts';

/** Manufacturer and model, plus when it was added if another device shares them. */
export function deviceLabel(
  device: Device,
  devices: readonly Device[],
  timeZone: string,
): string {
  const name = `${device.manufacturer} ${device.model}`;
  const twin = devices.some(
    d => d.id !== device.id && `${d.manufacturer} ${d.model}` === name,
  );
  if (!twin) return name;
  // ponytail: two twins added in the same minute still read alike; add the id if it ever happens.
  return `${name} (agregada el ${localDateTime(Date.parse(device.createdAt), timeZone)})`;
}
