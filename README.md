# Fit Tracker

Plataforma personal que lee una Huawei Band 10 por Bluetooth, guarda en el teléfono y sincroniza con un backend propio. Estado del proyecto: [docs/PROGRESS.md](docs/PROGRESS.md).

## Requisitos

Docker, Node 24 y pnpm 11. La app móvil se compila en la Mac, fuera de Docker.

## Primera vez

```bash
pnpm install --frozen-lockfile
cp apps/api/.env.example apps/api/.env   # completar AUTH_DEV_SECRET: openssl rand -hex 32
docker compose up -d --build
pnpm db:migrate:local
pnpm db:seed:local                       # usuarios sintéticos: alice y bob
pnpm simulate alice --days 7             # datos inventados
```

- Web: <http://127.0.0.1:5173>
- API: <http://127.0.0.1:3000>, con su documentación en <http://127.0.0.1:3000/docs>

Todo queda accesible solo desde esta máquina.

## Cuentas

```bash
pnpm user:create santiago "Santiago"   # pide la contraseña (12 caracteres o más) sin mostrarla
pnpm user:password santiago            # la cambia y cierra todas sus sesiones
```

La misma cuenta sirve en la web y en el teléfono. No hay registro abierto ni recuperación por correo. Alice y Bob son usuarios inventados y entran sin contraseña.

## Todos los días

```bash
docker compose up -d           # levantar; agregar --build si cambió una dependencia o configuración
docker compose ps              # estado
docker compose logs -f api     # errores
docker compose down            # detener, conserva los datos
```

Los cambios en `apps/api/src`, `apps/web/src` y `packages/contracts/src` se aplican al guardar.

`docker compose down -v` **borra la base**: hacer antes un respaldo. Si se pierde, el teléfono **no vuelve a enviar** lo que ya había confirmado, y crear la cuenta de nuevo no alcanza: hay que restaurar el respaldo.

```bash
docker compose exec -T postgres pg_dump -U fit_tracker -Fc fit_tracker > respaldo.dump
# restaurar en una base vacía, antes de migrar:
docker compose exec -T postgres pg_restore -U fit_tracker -d fit_tracker < respaldo.dump
```

Si ya enviaste datos de la pulsera, el respaldo contiene datos de salud: guardarlo cifrado y fuera del repositorio.

## App en el teléfono

Con el teléfono conectado por USB y `JAVA_HOME` (JDK 17) y `ANDROID_HOME` definidos:

```bash
pnpm --filter @fit-tracker/mobile install:phone   # compila e instala encima; no borra los datos
adb reverse tcp:3000 tcp:3000                     # el teléfono llega a la API de la Mac
```

La app instalada así abre sin la Mac. Para desarrollar con recarga al guardar: `adb reverse tcp:8081 tcp:8081` y `pnpm --filter @fit-tracker/mobile start`. **No desinstalarla**: se pierden la base cifrada y la vinculación con la pulsera.

Para ver tus datos en la web: en la app, elegir la pulsera y tocar **Reconectar** para leerla, después **Mis datos**, entrar con tu cuenta y **Enviar**. Nada se envía solo. Los datos quedan ligados a la primera cuenta que los envía, y Alice y Bob solo aceptan datos simulados.

## Ejemplo de pedido

```bash
TOKEN=$(curl -s http://127.0.0.1:3000/v1/auth/dev/login \
  -H 'content-type: application/json' -d '{"user":"alice"}' | jq -r .accessToken)
curl -s http://127.0.0.1:3000/v1/devices -H "authorization: Bearer $TOKEN"
```

## Verificación

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration          # necesita PostgreSQL levantado; usa bases propias
```

## Si algo falla

| Síntoma                     | Causa probable                                             |
| --------------------------- | ---------------------------------------------------------- |
| `env file ... not found`    | Falta `apps/api/.env`                                      |
| La API no queda `healthy`   | `docker compose logs api`: suele ser una variable inválida |
| Error 500 en una base nueva | Falta `pnpm db:migrate:local`                              |
| Alice o Bob no existen      | Falta `pnpm db:seed:local`                                 |
| Demasiados intentos         | Esperar 15 minutos o usar `pnpm user:password`             |
| `port is already allocated` | Otra API, web o PostgreSQL usa el 3000, 5173 o 5432        |
