// What the person reads when something fails: the native Bluetooth errors become a short sentence in Spanish.
// Anything not recognized keeps its original text, so no information is hidden. The diagnostic screen keeps the raw text.

/** The raw text of anything thrown. */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * The band refuses a file it does not have yet (status 144001): right after a reset, or before its first
 * measurement. Expected, not a failure: the screens say so without an error color.
 */
export const noDataYet = (error: unknown): boolean => /refused with status 144001/.test(errorText(error));

export function readableError(error: unknown): string {
  const text = errorText(error);
  if (/TimeoutCancellationException|Timed out waiting|No reply to 0x/.test(text)) return 'La pulsera no respondió a tiempo. ¿Está cerca y con batería?';
  if (/GATT status 133|Caused by: Disconnected/.test(text)) {
    return 'No se pudo conectar con la pulsera. Acercala al teléfono y probá de nuevo.';
  }
  if (noDataYet(text)) return 'La pulsera todavía no tiene esos datos.';
  return text;
}
