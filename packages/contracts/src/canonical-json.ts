/**
 * Deterministic JSON: object keys sorted by UTF-16 code unit, no whitespace, `undefined` members
 * left out (the RFC 8785 form for our payloads). The batch hash is SHA-256 over its UTF-8 bytes, so
 * phone and server agree whatever the key order.
 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const members = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`);
    return `{${members.join(',')}}`;
  }
  const json =
    typeof value === 'number' && !Number.isFinite(value)
      ? undefined
      : JSON.stringify(value);
  if (json === undefined)
    throw new TypeError(`Not representable in JSON: ${String(value)}`);
  return json;
}
