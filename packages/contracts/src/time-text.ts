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
