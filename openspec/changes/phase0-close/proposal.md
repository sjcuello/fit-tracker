## Why

Santiago decidió el 2026-12-20 cerrar la Fase 0 sin iOS (diferido, ADR 0003) y sin la prueba de convivencia con Huawei Health. La convivencia no se prueba porque vincular la pulsera desde otra app ya la reseteó de fábrica el 2026-12-19 (paso 6 de PROGRESS), y Huawei Health no está instalado. También pidió que la prueba de 24 h del segundo plano se haga después del despliegue, para no dejar la Mac prendida un día entero.

## What Changes

- Convivencia con Huawei Health: decidido **modo exclusivo** (la pulsera solo habla con nuestra app), sin ensayar los escenarios A–D. `DEVICE_CAPABILITIES.md` lo registra como decisión, no como resultado.
- Pasos 3 (scan desde la Mac) y 4 (descubrimiento GATT) de la Fase 0: superados por la app, que escanea, conecta y lee la pulsera.
- Tabla de fases de `docs/PROGRESS.md` al día: Fase 0 cerrada con iOS diferido, Fase 1 cumplida, Fase 2 casi completa, Fase 4 avanzada, y la cola de trabajo con sus changes.
- `background-sync` 2.3 (24 h) y `band-catch-up` 2.3 quedan anotadas para después del despliegue.

## Capabilities

### New Capabilities
- `phase0-close`: cierre de la Fase 0 y estado de fases al día.

### Modified Capabilities
- Ninguna.

## Impact

- `docs/PROGRESS.md`, `docs/DEVICE_CAPABILITIES.md`, `openspec/changes/background-sync/tasks.md`, `openspec/changes/band-catch-up/tasks.md`. Solo documentación.
