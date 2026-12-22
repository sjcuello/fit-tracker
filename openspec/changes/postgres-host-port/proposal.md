## Por qué

El PostgreSQL de desarrollo publicaba `127.0.0.1:5432`, el puerto por defecto que usan otros proyectos locales (por ejemplo el de lotería). Moverlo evita el `port is already allocated`.

## Qué cambia

- `docker-compose.yml`: el host publica `127.0.0.1:5434` (dentro de la red de Compose sigue siendo `postgres:5432`).
- `apps/api/.env.example`, `apps/api/test/support.ts`, README y ADR 0007 apuntan a `5434`.
- Cada `apps/api/.env` local tiene que pasar a `5434`.

## Verificación

- `docker compose up -d postgres` recrea el contenedor; el volumen `postgres-data` se conserva.
- `pnpm test:integration` y `pnpm db:migrate:local` conectan por `5434`.
