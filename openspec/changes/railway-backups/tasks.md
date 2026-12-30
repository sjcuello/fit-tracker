## 1. Copia fuera de Railway

- [x] 1.1 `backup.sh railway` con `pg_dump` por `railway ssh` y `pnpm db:backup:railway`
- [x] 1.2 `restore-check.sh` con `postgres:18-alpine` y conteo contra Railway para copias `fit-tracker-railway-*`; SQL por stdin porque `railway ssh` rearma los argumentos
- [x] 1.3 Primera copia y comprobación (2026-12-28, autorizadas): 12 tablas iguales a Railway (4.260 minutos, 7 noches, 145 segmentos, 3 entrenamientos, 226 lotes)
- [x] 1.4 README y ADR 0013
- [x] 1.6 LaunchAgent semanal (`pnpm db:backup:railway:weekly`, domingos 12:00, a `~/Backups/fit-tracker`, 8 semanas): el comando vive en el plist porque macOS no deja a launchd leer `~/Documents`; instalado y corrido con `launchctl kickstart` (salida 0) y la copia restaurada en PostgreSQL 18 con las 12 tablas iguales (2026-12-28)
- [ ] 1.7 Ver en `~/Backups/fit-tracker/backup.log` la primera corrida programada (domingo 3/1)
- [x] 1.5 `pnpm db:restore:check` con una copia local. Hecho el 30/12: copia nueva con `pnpm db:backup:local`, restaurada en un PostgreSQL descartable con las mismas filas en las 12 tablas

## 2. Railway

- [x] 2.1 Revisar Postgres → Backups en el panel: en Hobby solo se ven o restauran respaldos existentes; crear, programar y PITR piden Pro (2026-12-28). Sin respaldos de Railway
