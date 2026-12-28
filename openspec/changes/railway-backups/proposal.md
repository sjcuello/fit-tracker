## Why

La base de producción está en Railway Hobby (ADR 0013), que no crea respaldos: el programa automático, los manuales y PITR piden Pro (panel, 2026-12-28). La copia tiene que ser nuestra y fuera de Railway, que además sobrevive a que se borre el proyecto.

## What Changes

- `pnpm db:backup:railway`: `pg_dump` dentro del contenedor Postgres de Railway por `railway ssh` (cliente 18, igual al servidor, sin contraseñas fuera de Railway), guardado en `backups/` con permisos solo del dueño.
- `pnpm db:restore:check` reconoce una copia de Railway: la restaura en `postgres:18-alpine` descartable y compara filas por tabla contra Railway.
- `pnpm db:backup:railway:weekly`: LaunchAgent de macOS que hace la misma copia todos los domingos a `~/Backups/fit-tracker` y borra las de más de 8 semanas.
- README (sección Railway) y ADR 0013 (Sin verificar) actualizados.

## Capabilities

### New Capabilities
- `railway-backups`: respaldo de la base de Railway fuera de Railway y su comprobación.

## Impact

- `infra/db/backup/backup.sh`, `infra/db/backup/restore-check.sh`, `package.json` (un script), `README.md`, `docs/adr/0013-despliegue-aws.md`, `docs/PROGRESS.md`.
- Trae a la Mac una copia de datos de salud de producción (autorizado por Santiago el 2026-12-28); nunca a git.
