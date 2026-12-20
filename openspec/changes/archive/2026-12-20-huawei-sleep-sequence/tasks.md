## 1. Parser

- [x] 1.1 Contenedor `sequence_data` (cabecera, registros, resumen, detalle)
- [x] 1.2 Resumen `SLEEP_DETAILS`: campos por id, tipos de dato, rangos, marca `-1.0f`
- [x] 1.3 Etapas y su inicio (`bedTime`/`fallAsleepTime`)
- [x] 1.4 Tests construidos desde el formato (sin vectores upstream)

## 2. Cierre

- [x] 2.1 `pnpm typecheck` y `pnpm test` en verde (111/111)
- [x] 2.2 Actualizar `docs/PROGRESS.md` y `docs/REUSE_MATRIX.md`
- [x] 2.3 Noche real de la Band 10 (2026-12-20): resumen (02:53 a 10:18, puntaje 84) y 24 tramos de etapas; los horarios salen coherentes, así que son segundos Unix. Los gates 143/199 no quedaron registrados: la descarga funcionó sin comprobarlos aparte
- [x] 2.4 TruSleep: no hizo falta escribir el ajuste; la pulsera registró la noche como quedó después del reset
