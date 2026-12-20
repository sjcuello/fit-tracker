## 1. Implementación

- [x] 1.1 Barrera de protocolos: quitar los 36 nombres sin usuarios externos (verificado con `rg -w` fuera de protocolos y en las pruebas)
- [x] 1.2 `fromHex` en la barrera; la autoprueba cripto lo importa. `toHex` no se unifica (mayúsculas vs minúsculas)
- [x] 1.3 Diagnóstico de la app: batería con `readBatteryPercent(link.exchange)`, mismo formato de línea
- [x] 1.4 `errorText` en `readable-error.ts` de storage; lo usan `readableError`, `band-reading.ts` y la app móvil
- [x] 1.5 `INCOMPLETE_DAY_HOURS` en `@fit-tracker/contracts`; lo importan `period.ts` (web) y `coverage.ts` (storage)

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate cleanup-duplicates`
