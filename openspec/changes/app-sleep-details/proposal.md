## Why

La pulsera ya manda, con cada noche, la FC promedio, la HRV, la SpO2 y las respiraciones por minuto, y el teléfono las guarda en `sleep_sessions`, pero la app solo muestra duración, horario, puntaje y etapas; esos promedios solo se ven en la web. En el Historial, cada día ya calcula la FC mínima y máxima pero no la muestra. Son mejoras que no necesitan el teléfono para implementarse; la prueba física queda para cuando vuelva.

## What Changes

- Hoy, tarjeta de sueño: además del puntaje y el horario, muestra FC promedio durmiendo, HRV promedio, SpO2 promedio y respiraciones por minuto, con los mismos nombres que la web. Un valor que la pulsera no mandó se ve como "—", nunca 0. Los cuatro entran en la descripción para lector de pantalla.
- Historial: cada día suma una columna de FC "mínima–máxima" ("—" sin datos); la fila sigue entrando en un teléfono de ~360 dp y la leyenda de columnas lo nombra.
- Fuera de alcance: promedios de sueño en el Historial, la base de HRV, cambios de lectura o de esquema.

## Capabilities

### New Capabilities

- `app-sleep-details`: detalle de la noche y FC diaria a la vista en la app.

### Modified Capabilities

- Ninguna.

## Impact

- `apps/mobile/DayScreen.tsx` (solo la tarjeta de sueño y su consulta), `apps/mobile/History.tsx` (columna de FC). Sin cambios de esquema: las columnas ya existen en `packages/storage`.
