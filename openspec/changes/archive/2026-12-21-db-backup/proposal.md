## Why

El maestro pide backups con una restauración probada, y el ADR 0013 lo repite para la nube (`db dump` cifrado y restaurado en Compose). Hoy la base local, que tiene los datos reales de Santiago, no tiene ningún respaldo.

## What Changes

- `pnpm db:backup:local`: copia la base de Compose con `pg_dump` (formato custom) a `backups/`, que no entra a git y queda legible solo por el dueño.
- `pnpm db:restore:check [archivo]`: restaura la copia (la última si no se dice cuál) en un PostgreSQL descartable con la misma imagen y compara la cantidad de filas de cada tabla con la base local. Nunca escribe en la base local.

## Capabilities

### New Capabilities
- `db-backup`: respaldo local con restauración comprobada.

### Modified Capabilities
- Ninguna.

## Impact

`infra/db/backup/`, `package.json`, `.gitignore`. Sin dependencias nuevas: usa `pg_dump`, `pg_restore` y `psql` de la imagen de PostgreSQL.
