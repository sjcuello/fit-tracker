// One way to say when something happened on a screen (openspec/changes/settings-redesign): relative while it is
// recent, the hour today or yesterday, the date before that.

// Built by hand: Node and Hermes disagree on 12 or 24 hours for es-AR.
const hour = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** "hace un momento", "hace 5 min", "hoy 14:30", "ayer 22:10" or "3 dic", in the phone's zone. */
export function shortTime(at: number, now = Date.now()): string {
  const ago = now - at;
  if (ago >= 0 && ago < 60_000) return 'hace un momento';
  if (ago >= 0 && ago < 3_600_000) return `hace ${Math.floor(ago / 60_000)} min`;
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).getTime();
  if (at >= midnight && at < midnight + 86_400_000 + 3_600_000) return `hoy ${hour(at)}`;
  if (at >= yesterday && at < midnight) return `ayer ${hour(at)}`;
  return new Date(at).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
}

const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] as const;

/**
 * A day and hour that may lie ahead (openspec/changes/alert-times): "hoy 20:59", "mañana 02:59", "ayer 22:10" or
 * "el jue 24 02:59", with its article so it reads after "desde" or "hasta". 24 hours, built by hand.
 */
export function dayAndHour(at: number, now = Date.now()): string {
  const today = new Date(now);
  const start = (offset: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset).getTime();
  if (at >= start(0) && at < start(1)) return `hoy ${hour(at)}`;
  if (at >= start(1) && at < start(2)) return `mañana ${hour(at)}`;
  if (at >= start(-1) && at < start(0)) return `ayer ${hour(at)}`;
  const d = new Date(at);
  return `el ${WEEKDAYS[d.getDay()]} ${d.getDate()} ${hour(at)}`;
}
