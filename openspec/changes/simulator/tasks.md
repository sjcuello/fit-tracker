## 1. Generador

- [x] 1.1 Minutos, noches, actividad y huecos con semilla y reloj virtual
- [x] 1.2 Guardado con fuente `simulator`

## 2. Comando

- [x] 2.1 `pnpm simulate`

## 3. Verificación

- [x] 3.1 Tests del generador (6/6): determinismo, ventana móvil, cruce de medianoche, huecos, sin HRV, desorden y duplicados
- [x] 3.2 Integración: dos días por el outbox real hasta PostgreSQL, dos veces, sin duplicados (23/23)
- [x] 3.3 `pnpm simulate` contra la API levantada: dos corridas seguidas, dos usuarios, API apagada y usuario inválido
- [x] 3.4 `pnpm -r typecheck` y `pnpm test` en verde (148/148)
- [x] 3.5 `docs/PROGRESS.md` y `CLAUDE.md`
