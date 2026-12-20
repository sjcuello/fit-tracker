## Why

La Band 10 registra pasos por minuto pero ninguna muestra de FC. En Gadgetbridge la medición automática es un ajuste aparte (`0x07/0x17`), apagado por defecto; una medición manual en la pulsera (68 lpm) no apareció en los registros por minuto.

## What Changes

- `enableAutomaticHeartRate`: enciende la medición automática; un estado de error de la pulsera es `COMMAND_REJECTED`.
- Botón "FC automática" en la pantalla de diagnóstico, con confirmación, solo si la pulsera declara el comando.
- El parser de minutos deja ausentes FC, FC en reposo y SpO2 cuando llegan en `0` o fuera de rango: la Band 10 manda `0` en la FC en reposo no medida.
- Fuera de alcance: apagarla desde la app, modo en tiempo real, alertas de FC alta/baja, SpO2 automática.

Reutilización: GB `b7bbf2c3b` `FitnessData.EnableAutomaticHeartrate`, gate de `HuaweiState.supportsHeartRate`.

Hardware: escritura de configuración aprobada por Santiago el 2026-12-19. Gasta algo más de batería.

## Capabilities

### New Capabilities

- `huawei-automatic-heart-rate`: activación de la medición automática de FC.

### Modified Capabilities

(ninguna)

## Impact

- `packages/protocols/src/huawei/` (`fitness.ts`, su test, `errors.ts`, `index.ts`); `apps/mobile/App.tsx`.
- Sin dependencias nuevas.
