## Contexto

Relevado en Gadgetbridge @ b7bbf2c3b (`.research/gadgetbridge`):

- **Medición** (`HuaweiStressCalibration`): `0x19/0x01` con `0x01 = 3` abre la prueba de RR; la pulsera manda `0x19/0x05` sin pedirlos, cada uno con `0x82{0x83{0x04 rri u16, 0x05 sqi u8}…}`; a los 60 s, `0x19/0x01` con `0x01 = 4` la cierra. Se descartan los RR con `sqi = 0`. GB no espera respuesta a abrir/cerrar.
- **Cálculo** (`HuaweiStressHRVCalculation`, 827 líneas): `calculateStressHRVParameters(rri, sqi, signalTime)` → 10 floats (dominio del tiempo y de la frecuencia). `HuaweiStressScoreCalculation`: normaliza, combina con coeficientes → `scoreFactor` (0–7) → puntaje 15–90 → nivel 1–4. `calibrateScoreFactor(userScore 40–70, factor)` = 80 % lo que dice la persona y 20 % lo medido.
- **Activación** (`SetStressRequest`): `0x20/0x09` con `0x01 = 1`, `0x02` puntaje u8, `0x03` 12 float32 big-endian (los 10 parámetros y dos ceros), `0x04` fin de la medición en segundos u32. Desactivar: `0x01 = 2` solo. GB no espera respuesta.
- **Emotion** (`HuaweiDataSyncEmotion`, si el bit 206 está): DataSync `0x37/0x01` con `0x01 "hw.health.emotion"`, `0x02 "hw.watch.health.emotion"`, `0x83{0x84{0x05 900500028 u32, 0x06 1 u8, 0x07 <TLV 0x01 estado>}}`. Necesita el bit 83. GB lo manda antes del `0x20/0x09` al activar, y solo él al desactivar.
- La Band 10 lista `0x19: 01` y `0x20: 09`; los bits 206 y 83 dan true; `0x37` no aparece en la lista de servicios, igual que en GB (que se guía por los bits).

## Decisiones

- Portar tal cual (reutilizar, maestro §2.1) a `packages/protocols/src/huawei/stress-calibration.ts` (paquetes y flujo) y `stress-hrv.ts` (cálculo puro). Queda en protocolos y no en `algorithms` porque es el formato que la pulsera espera, no un algoritmo nuestro.
- Activar y desactivar se mandan con `exchange` y, si la pulsera no responde en 5 s, se toma como enviado (GB no espera respuesta); se registra lo que pase. Si responde con `0x7f` distinto de 100000, error.
- La calibración no se guarda: la pulsera la guarda al activarse. Recalibrar = medir de nuevo.
- Sin pantalla nueva: botones en Diagnóstico con confirmación, como FC/SpO2. Tras medir, un diálogo muestra puntaje y nivel y pide confirmar antes de escribir.
- Sin el ajuste por cómo se siente uno: en GB es opcional y apagado por defecto, y los diálogos de Android tienen tres botones. Se agrega si el puntaje medido no coincide con lo que se siente.

## Riesgos

- El cálculo es una caja negra de Huawei reconstruida por GB; se valida con un test que compare contra un caso calculado con el código Java de GB si se puede, o al menos con propiedades (rango, determinismo).
- La pulsera puede no aceptar la calibración de un tercero en este firmware: se registra en `DEVICE_CAPABILITIES.md` como `failed_on_current_firmware` con evidencia.
