## 1. Parser

- [x] 1.1 Contenedor `sequence_data` (cabecera, registros, resumen, detalle)
- [x] 1.2 Resumen `SLEEP_DETAILS`: campos por id, tipos de dato, rangos, marca `-1.0f`
- [x] 1.3 Etapas y su inicio (`bedTime`/`fallAsleepTime`)
- [x] 1.4 Tests construidos desde el formato (sin vectores upstream)

## 2. Cierre

- [x] 2.1 `pnpm typecheck` y `pnpm test` en verde (111/111)
- [x] 2.2 Actualizar `docs/PROGRESS.md` y `docs/REUSE_MATRIX.md`
- [ ] 2.3 **blocked/unverified** — resumen y etapas de una noche real de la Band 10: requiere el vínculo, una noche de uso y la descarga (`huawei-file-download` 3.3); confirmar unidades de tiempo y gates 143/199
- [ ] 2.4 **decisión pendiente** — si hace falta activar TruSleep en la pulsera (escritura de ajuste) para que registre el detalle
