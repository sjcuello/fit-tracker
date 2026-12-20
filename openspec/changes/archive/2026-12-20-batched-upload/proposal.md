## Why

ADR 0013 (propuesto) y `docs/research/2026-12-20-aws.md`: en la nube cada subida despierta la base (~5 min despierta), así que subir cada 15 min agota el plan gratuito. Es uno de los tres cambios locales que el ADR pide antes de tocar AWS (Fase 5 del maestro, §13). La app tiene que seguir leyendo la pulsera igual que ahora, pero subir agrupado.

## What Changes

- Un intervalo de subida fijo de 1 hora (`UPLOAD_EVERY_MS`, marcado `ponytail:` para volverlo un ajuste si hace falta).
- La hora del último envío que terminó bien se guarda en `local_settings` (`sync.lastSentAt`) de la base local.
- Los caminos automáticos (segundo plano, lectura al abrir o volver a la app) leen la pulsera y guardan como ahora, pero solo envían si pasó el intervalo desde el último envío (o nunca hubo uno, o el reloj volvió para atrás). Si no envían, el registro en vivo dice "Envío: se agrupa, el próximo a las HH:MM".
- Los caminos manuales envían enseguida como ahora: "Enviar" y "Actualizar".
- La regla "¿toca enviar?" es una función pura (`uploadDue`) en `packages/storage`, con prueba `node:test`.
- Ajustes → Segundo plano dice "Lee cada 15 min o más; sube cada 1 h, con red; próximo envío HH:MM".
- Nada cambia en el outbox: lo diferido espera en el teléfono y la píldora "N datos sin enviar" lo sigue contando.
- Fuera de alcance: intervalo configurable, cambios en la API.

## Capabilities

### New Capabilities

- `batched-upload`: subida agrupada de lo leído, como mucho una vez por intervalo en los envíos automáticos.

### Modified Capabilities

- `daily-use`: la lectura al abrir la app lee siempre, pero el envío se agrupa. Tirar para actualizar es un gesto explícito: envía enseguida, como "Actualizar".

## Impact

- `packages/storage/src/background-run.ts` (`UPLOAD_EVERY_MS`, `uploadDue`) y su prueba.
- `apps/mobile/syncDay.ts` (guarda el último envío, `nextUpload`, `batched`, `time` movida acá), `apps/mobile/background.ts`, `apps/mobile/DayScreen.tsx`.
- La capability `band-background` del change `background-sync` (sin archivar) dice "con el mismo resultado que Actualizar"; el envío ahora se agrupa según `batched-upload`.
