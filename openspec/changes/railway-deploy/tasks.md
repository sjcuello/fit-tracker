## 1. Preparación local

- [x] 1.1 Etapa `production` en el `Dockerfile` (con migraciones) y `.dockerignore`
- [x] 1.2 `WEB_ROOT` en la config y `useStaticAssets` en `bootstrap.ts`
- [x] 1.3 README: imagen y variables para Railway
- [x] 1.4 Prueba en la Mac con un Postgres descartable: migraciones, `/health/ready` 200, web 200, `/docs` 404, `/v1/me` 401, login web con cookie `Secure`, login del teléfono 200, origen ajeno 401; memoria API 102 MiB y Postgres 37 MiB
- [x] 1.5 `pnpm typecheck`, `pnpm lint`, `pnpm --filter @fit-tracker/api test` (9) y `pnpm test:integration` (80)

## 2. Railway (cada paso con autorización de Santiago)

- [ ] 2.1 Santiago crea el proyecto con Postgres y un servicio desde el repo; tope de gasto (mínimo USD 10) y Replica Limits
- [ ] 2.2 Variables del README, healthcheck `/health/ready` y dominio público
- [ ] 2.3 Migraciones con el runner, una vez
- [ ] 2.4 Cuentas con `accounts-cli` (la contraseña la escribe Santiago)
- [ ] 2.5 Datos de la Mac: `pg_dump` y restauración (sube datos de salud: autorización explícita)
- [ ] 2.6 App con `EXPO_PUBLIC_API_URL` de Railway, reinstalada; un envío y la web probados en el moto g84
- [ ] 2.7 Medir el uso la primera semana en el panel de Railway
