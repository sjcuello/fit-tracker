## Why

Lo importante es que los datos queden en el teléfono; la nube se consulta de vez en cuando. Con el envío automático cada 1 h, una base que se duerme a los 5 min (Amplify Gen 3 Basic, ADR 0013) queda justa en los 100 BCU-h por mes con dos teléfonos, y con la web se puede pasar (`docs/research/2026-12-20-aws.md` §3.1). Santiago eligió enviar cada 4 h: unas 12 veces por día entre dos teléfonos, ~15–30 BCU-h por mes más la web. "Actualizar" sigue enviando en el momento.

## What Changes

- `UPLOAD_EVERY_MS` pasa de 1 h a 4 h (`packages/storage/src/background-run.ts`). Ajustes lo muestra solo ("envía cada 4 h"), porque el texto sale de la constante.
- Las specs `batched-upload` y `daily-use` cambian "1 hora" por "4 horas".
- Docs: README, ADR 0013 y `docs/research/2026-12-23-hosting.md` dicen 4 h.
- Sin cambios: la lectura de la pulsera cada 15 min, los envíos manuales, el outbox.

## Capabilities

### New Capabilities

- Ninguna.

### Modified Capabilities

- `batched-upload`: el intervalo de los envíos automáticos pasa a 4 horas.
- `daily-use`: los escenarios de lectura al abrir usan el intervalo de 4 horas.

## Impact

- `packages/storage/src/background-run.ts` (constante y comentario `ponytail:`).
- La web puede mostrar hasta 4 h de atraso si nadie toca "Actualizar"; hasta 4 h de datos quedan solo en el teléfono.
