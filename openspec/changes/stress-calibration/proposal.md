## Why

La Band 10 no deja medir estrés: pide calibrarlo primero desde la app del teléfono, y la app de Huawei no se usa (modo exclusivo, Fase 0). Sin calibración no hay estrés (Fase 4, maestro §15). Santiago autorizó calibrar desde nuestra app y escribir el resultado en la pulsera (20/12).

## What Changes

- Medición de calibración de 60 s desde Diagnóstico: la pulsera manda intervalos RR en vivo, la app calcula los 10 parámetros de HRV y el puntaje como Gadgetbridge.
- Escritura en la pulsera, con confirmación: activa el estrés automático con la calibración (`0x20/0x09`) y el interruptor "emotion" (DataSync `0x37/0x01`), porque la Band 10 anuncia los bits 206 y 83.
- Botón para desactivarlo (mismos comandos, estado apagado).
- Después, la lectura del archivo `rrisqi_data.bin` (ya hecha en `band-metrics-discovery`) muestra si llegan mediciones.

## Capabilities

### New Capabilities
- `stress-calibration`: calibrar y activar el estrés automático de la Band 10 sin la app de Huawei.

### Modified Capabilities
- Ninguna.

## Impact

- `packages/protocols` (paquetes de prueba RR, estrés, DataSync; cálculo HRV y puntaje portados de Gadgetbridge, AGPL), `apps/mobile` (Diagnóstico), `docs/DEVICE_CAPABILITIES.md`, `docs/third-party.md`.
- Escribe en la pulsera: autorizado por Santiago para este change. No guarda la calibración en la base ni la sube a la API.
