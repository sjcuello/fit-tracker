## 1. Paquete `storage`

- [x] 1.1 Puerto `SqlDatabase`, migraciones por `user_version` y esquema v1
- [x] 1.2 Adaptador `node:sqlite` para tests
- [x] 1.3 Repositorios: dispositivo, minutos, noches, cursores
- [x] 1.4 Tests: migración idempotente, STRICT/FK, revisión, cursor atómico y monótono, reemplazo de segmentos

## 2. App

- [x] 2.1 `expo-sqlite` con SQLCipher (`useSQLCipher`) y `allowBackup=false`
- [x] 2.2 Adaptador con clave del almacén seguro y transacciones en la conexión con clave
- [x] 2.3 La pantalla de diagnóstico guarda minutos y noches
- [x] 2.4 En el moto g84: la base se abre y migra tras la reconexión; cabecera del archivo aleatoria, sin texto plano del esquema en `.db` ni `-wal`; el paquete instalado no tiene `ALLOW_BACKUP`

## 3. Cierre

- [x] 3.1 `pnpm -r typecheck` y `pnpm -r test` en verde (116/116)
- [x] 3.2 Actualizar `docs/PROGRESS.md`
- [x] 3.3 Filas reales guardadas (2026-12-20): minutos con pasos y FC, y una noche; los mismos conteos en el teléfono y en PostgreSQL, sin duplicados
