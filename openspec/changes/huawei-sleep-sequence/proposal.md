## Why

Sueño y HRV son P1 (maestro §5.3). En la Band 10 el sueño legacy (`0x07/0x0C–0x0D`) es fragmentario según Huawhoop (soporte en nuestra pulsera sin probar) y el parser TruSleep de GB no calcula etapas; el resumen útil es el diccionario `SLEEP_DETAILS` (700013) que llega como archivo `sequence_data` (change `huawei-file-download`). Huawhoop sacó de ahí HRV real en la Band 10 (2 noches, 19 y 48 ms).

## What Changes

- Parser del contenedor `sequence_data`: cabecera, registros, resumen y detalle; estricto ante truncados.
- Resumen `SLEEP_DETAILS`: 39 campos por id de diccionario (horarios, score, eficiencia, FC, SpO2, respiración, HRV y sus líneas de base, RDI, despertares), con los rangos de GB; valores fuera de rango o `-1.0f` quedan ausentes en vez de `-1`.
- Etapas: segmentos `light`/`rem`/`deep`/`awake`/`nap` desde el detalle, y el inicio según `bedTime`/`fallAsleepTime` (`getTime` de GB).
- Fuera de alcance: persistencia, sesión de sueño en la fecha de despertar (maestro §7.1), activar TruSleep en la pulsera (escritura: decisión aparte).

Reutilización: GB `b7bbf2c3b` `HuaweiSequenceDataFileParser`, `HuaweiSequenceDataParserBase`, `HuaweiTrueSleepSequenceDataParser`, mapa de etapas de `HuaweiSleepSessionProvider.kt`.

Hardware: no requiere la pulsera. Sin vectores upstream ni captura propia: tests construidos desde el formato; contra la Band 10 queda `unverified`.

## Capabilities

### New Capabilities

- `huawei-sleep-sequence`: lectura del resumen y las etapas de sueño del diccionario `SLEEP_DETAILS`.

### Modified Capabilities

(ninguna)

## Impact

- `packages/protocols/src/huawei/`: nuevo `sleep-sequence.ts` y su test; código de error `MALFORMED_SEQUENCE`.
- Sin dependencias nuevas.
