## 1. Scripts

- [x] 1.1 `infra/db/backup/backup.sh` y `pnpm db:backup:local`; `backups/` en `.gitignore`, permisos 700/600
- [x] 1.2 `infra/db/backup/restore-check.sh` y `pnpm db:restore:check`, contenedor descartable con la imagen de Compose

## 2. Verificación

- [x] 2.1 2026-12-21 10:39: copia de 140 KB; restaurada con 11 tablas y las mismas filas que la base local (21.014 minutos, 14 noches, 76 lotes)
- [x] 2.2 Un archivo cortado falla en `pg_restore` con código 1 y no deja contenedores
