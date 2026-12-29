## Why

Santiago quiere ver y cambiar desde el teléfono los objetivos de actividad de la Band 10. La investigación está en `band-goals-research` y la evidencia en `docs/DEVICE_CAPABILITIES.md`:

- Cuando se cambia un objetivo en la pulsera, ella manda el valor nuevo sola.
- Si se le pregunta (`configAction = 2`), no responde.
- Para fijarlo se usa el mismo mensaje que manda ella, enviado desde el teléfono. Así lo hace Gadgetbridge.

## What Changes

- **Codec:** `packages/protocols/src/huawei/goals.ts`, portado de Gadgetbridge `HuaweiDataSyncGoals`.
  - Arma el pedido para fijar un objetivo y lee los objetivos que manda la pulsera.
  - Cubre pasos, calorías (la pulsera las guarda en cal; el codec las pasa a kcal), minutos de ejercicio y horas de pie.
- **Guardado:** la conexión permanente guarda en el teléfono cada objetivo que manda la pulsera, con la hora.
- **Ajustes → Pulsera → Objetivos:**
  - muestra el último valor de cada objetivo y desde cuándo; "Sin dato" si la pulsera nunca lo mandó, nunca 0;
  - permite fijar un objetivo nuevo dentro de un rango razonable;
  - guardar necesita la pulsera conectada por la conexión permanente.
- **Registro:** la conexión permanente anota en Diagnóstico → Registro, con su contenido, todo `0x37/*` que manda la pulsera. Así se ve cualquier otro objetivo que llegue.

## Fuera de alcance

- Mostrar el progreso del día contra el objetivo en Hoy: queda para después, si Santiago lo quiere.
- Los recordatorios de objetivos (900200004, 900200010, 900200011).
- La web y la API: los objetivos quedan en el teléfono.

## Impact

- `packages/protocols/src/huawei/goals.ts` (+ test), `index.ts`
- `apps/mobile/band.ts`, `Goals.tsx`, `Settings.tsx`, `Root.tsx`
- Escribe en la pulsera solo cuando Santiago guarda un objetivo (autorizado el 29/12).
