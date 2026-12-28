## 1. Preparación local

- [x] 1.1 Etapa `production` en el `Dockerfile` (con migraciones) y `.dockerignore`
- [x] 1.2 `WEB_ROOT` en la config y `useStaticAssets` en `bootstrap.ts`
- [x] 1.3 README: imagen y variables para Railway
- [x] 1.4 Prueba en la Mac con un Postgres descartable: migraciones, `/health/ready` 200, web 200, `/docs` 404, `/v1/me` 401, login web con cookie `Secure`, login del teléfono 200, origen ajeno 401; memoria API 102 MiB y Postgres 37 MiB
- [x] 1.5 `pnpm typecheck`, `pnpm lint`, `pnpm --filter @fit-tracker/api test` (9) y `pnpm test:integration` (80)

## 2. Railway (cada paso con autorización de Santiago)

- [x] 2.1 Santiago crea el proyecto con Postgres y un servicio desde el repo; tope de gasto (mínimo USD 10) y Replica Limits
- [x] 2.2 Variables del README, healthcheck `/health/ready` y dominio público
- [x] 2.3 Migraciones con el runner, una vez
- [x] 2.4 Cuentas: viajaron con los datos (solo `santiago`; `alice` y `bob` quedaron en la Mac), sin `accounts-cli`
- [x] 2.5 Datos de la Mac: `pg_dump` y restauración (sube datos de salud: autorización explícita, dada 2026-12-28; 4.205 minutos, 7 noches, 3 entrenamientos y el perfil, iguales en las dos bases)
- [x] 2.6 App con `EXPO_PUBLIC_API_URL` de Railway, reinstalada; un envío y la web probados en el moto g84 (2026-12-28: "Enviar (55)" dejó 1 lote con 55 registros en Railway y 0 en la Mac; el token anterior siguió valiendo; el perfil carga)
- [ ] 2.7 Medir el uso la primera semana en el panel de Railway
- [x] 2.8 Regenerar la contraseña del Postgres de Railway (quedó escrita en el chat): Santiago con Config → Connection (2026-12-28); la API siguió respondiendo y el login funciona; `apps/api/.env.railway` borrado (el túnel muestra la nueva cuando haga falta)
