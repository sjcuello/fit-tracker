## Why

La base de producción está en Railway Hobby (ADR 0013), que arranca sin respaldos. Los respaldos de Railway, además, se pierden si se borra el volumen o el proyecto: hace falta una copia fuera de Railway.

## What Changes

- Programa de respaldos de Railway (Daily y Weekly) activado por Santiago en el panel del Postgres.
- `pnpm db:backup:railway`: `pg_dump` dentro del contenedor Postgres de Railway por `railway ssh` (cliente 18, igual al servidor, sin contraseñas fuera de Railway), guardado en `backups/` con permisos solo del dueño.
- `pnpm db:restore:check` reconoce una copia de Railway: la restaura en `postgres:18-alpine` descartable y compara filas por tabla contra Railway.
- README (sección Railway) y ADR 0013 (Sin verificar) actualizados.

## Capabilities

### New Capabilities
- `railway-backups`: respaldo de la base de Railway fuera de Railway y su comprobación.

## Impact

- `infra/db/backup/backup.sh`, `infra/db/backup/restore-check.sh`, `package.json` (un script), `README.md`, `docs/adr/0013-despliegue-aws.md`, `docs/PROGRESS.md`.
- Trae a la Mac una copia de datos de salud de producción (autorizado por Santiago el 2026-12-28); nunca a git.
