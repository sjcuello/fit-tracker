## Why

"Mis datos" y el detalle de la última corrida en segundo plano muestran el error nativo tal cual, por ejemplo `Call to function 'HuaweiBle.connect' has been rejected. → Caused by: Disconnected (GATT status 133)` o `kotlinx.coroutines.TimeoutCancellationException: Timed out waiting for 10000 ms`. La persona no sabe qué hacer con eso. Pulido de la Fase 2 (maestro §15): la app se usa a diario y los fallos de conexión son lo más común.

## What Changes

- Una función pura, `readableError`, que convierte un error en una frase corta en español para la persona:
  - GATT 133 o desconexión al conectar: "No se pudo conectar con la pulsera. Acercala al teléfono y probá de nuevo."
  - Timeout de la pulsera: "La pulsera no respondió a tiempo. ¿Está cerca y con batería?"
  - Todo lo demás (incluidos "La pulsera ya se está usando" y los errores de red/API, que ya son legibles) conserva su texto original: nunca se esconde información.
- Se usa donde estos errores llegan a la pantalla: errores de "Actualizar" y "Enviar" en "Mis datos", el motivo del sueño sin leer y el detalle de la corrida en segundo plano.
- Fuera de alcance: la pantalla de diagnóstico (`App.tsx`) sigue mostrando el error crudo.

Reutilización: sigue el precedente de `backgroundRun` (lógica pura en `packages/storage`, probada con `node --test`), sin dependencias nuevas.

## Capabilities

### New Capabilities

- `readable-band-errors`: mensajes de error de la pulsera entendibles para la persona.

### Modified Capabilities

- Ninguna.

## Impact

- `packages/storage` (`readable-error.ts` y su prueba, `background-run.ts`, `index.ts`).
- `apps/mobile/DayScreen.tsx`.
- Sin migraciones, sin cambios de protocolo ni de API.
