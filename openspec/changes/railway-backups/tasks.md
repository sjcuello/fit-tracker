## 1. Copia fuera de Railway

- [x] 1.1 `backup.sh railway` con `pg_dump` por `railway ssh` y `pnpm db:backup:railway`
- [x] 1.2 `restore-check.sh` con `postgres:18-alpine` y conteo contra Railway para copias `fit-tracker-railway-*`; SQL por stdin porque `railway ssh` rearma los argumentos
- [x] 1.3 Primera copia y comprobación (2026-12-28, autorizadas): 12 tablas iguales a Railway (4.260 minutos, 7 noches, 145 segmentos, 3 entrenamientos, 226 lotes)
- [x] 1.4 README y ADR 0013
- [ ] 1.5 `pnpm db:restore:check` con una copia local (sin verificar: los contenedores de la Mac están apagados)

## 2. Railway

- [x] 2.1 Revisar Postgres → Backups en el panel: en Hobby solo se ven o restauran respaldos existentes; crear, programar y PITR piden Pro (2026-12-28). Sin respaldos de Railway
