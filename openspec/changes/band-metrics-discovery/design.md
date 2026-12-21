## Contexto

Investigación del 2026-12-20 sobre las copias de referencia en `.research/` (Gadgetbridge, Huawhoop), cruzada con el mapa de comandos de la Band 10 en `docs/DEVICE_CAPABILITIES.md`. Solo lectura: no se tocó la pulsera.

## Hallazgos

### SpO2
- Se activa con una **escritura**: `0x07/0x24`, TLV `0x01 = bool`, cifrada (GB `FitnessData.java`, `SetAutomaticSpoRequest.java`; gate GB `supportsCommandForService(0x07, 0x24)`). La alerta de SpO2 bajo es `0x07/0x25` (opcional).
- Los datos llegan en los registros por minuto `0x07/0x0A–0x0B`, que ya parseamos (`fitness.ts`). Huawhoop activó lo mismo en una Band 10 y obtuvo 74 muestras en 24 h.
- La Band 10 **declara** `07/24` y `07/25`. Lo más probable es que el SpO2 nunca aparezca porque nunca se envió la activación.
- Falta: `enableAutomaticSpo`, copia de `enableAutomaticHeartRate` con `0x24`.

### Estrés
- Se activa con una **escritura**: `0x20/0x09` (`0x01=1`, `0x02` puntaje, `0x03` 12 floats, `0x04` hora de fin), pero necesita una **semilla de calibración**: o 60 s de RRI en vivo (`0x19/0x01` tipo 3 abre el sensor, `0x19/0x05` trae los datos, tipo 4 cierra), o la última entrada de un archivo de estrés ya bajado. GB no lo activa sin calibración.
- Los datos llegan en el archivo `rrisqi_data.bin` (tipo RRI `0x10`). **El archivo vacío es lo esperable mientras el estrés automático esté apagado.**
- La Band 10 declara `20/09` y `19/01`, y el bit 206 de capacidades extendidas (configuración "emotion" por DataSync `0x37`, que no consultamos). `19/05` y el servicio `0x37`: sin saber.
- Riesgo: Huawhoop tiene notas contradictorias sobre RRI tipo 3 en la Band 10 (bloqueado con `0x0001ec38` en un caso, funcionó tras un reset en otro).
- Falta: `parseRri`, el cálculo de rasgos y puntaje (GB `HuaweiStressHRVCalculation`), `setAutomaticStress` y la calibración RRI.

### Entrenamientos
- **No hace falta escribir**: el servicio `0x17` se lee (cantidad `0x07`, totales `0x08`, datos `0x0A`, ritmo `0x0C`; GB `Workout.java`, `HuaweiWorkoutSyncManager.java`).
- La Band 10 declara `17/01 04 06 07 0b 0c 12 15 17`; `08`, `0a`, `14` y `16` no se consultan en la tabla de GB, así que no se sabe.
- Falta todo el servicio `0x17` en `packages/protocols`.

## Orden propuesto

1. **SpO2**: `enableAutomaticSpo` (con prueba) y enviarla una vez, con OK de Santiago (escritura). Comparar una medición de la pulsera con los registros.
2. **Entrenamientos** (solo lectura): portar cantidad y totales, registrar una caminata corta en la pulsera y leerla; datos y ritmo si hay entrenamientos.
3. **Estrés**: portar `parseRri` (solo lectura, con fixtures); probar si una medición manual de estrés en la pulsera llena el archivo (sin escritura); recién después `setAutomaticStress` o la calibración RRI, con OK de Santiago.

Cada escritura se pide por separado; nada se activa sin autorización.
