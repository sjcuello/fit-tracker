## 1. Base

- [x] 1.1 `docker-compose.yml` con PostgreSQL 17 fijado por digest, en loopback
- [x] 1.2 Runner de migraciones, `0001_users_devices.sql` y usuarios sintéticos

## 2. API

- [x] 2.1 Configuración validada, errores, `requestId`, health y OpenAPI
- [x] 2.2 Autenticación dev y `GET /v1/me`
- [x] 2.3 `POST` y `GET /v1/devices`

## 3. Verificación

- [x] 3.1 `pnpm test:integration` contra PostgreSQL real (13/13): tokens inválidos, acceso cruzado, registro en paralelo, migración fallida, runners simultáneos, base caída
- [x] 3.2 `pnpm db:up`, `db:migrate:local`, `db:seed:local` y la API levantada: 401 sin token, 200 con token; no arranca con `NODE_ENV=production`
- [x] 3.3 `pnpm -r typecheck` y `pnpm -r test` en verde (141/141)
- [x] 3.4 ADR 0007, `docs/PROGRESS.md`, `CLAUDE.md`
