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

Para ver tus datos en la web: en la app, **Ajustes → Entrar** con tu cuenta, y en **Hoy** tocar **Actualizar** (o tirar hacia abajo): lee la pulsera ya vinculada y envía enseguida. Con **Segundo plano** encendido (en Ajustes), la app lee sola cada 15 minutos o más y sube cada 4 h, con red. Los datos quedan ligados a la primera cuenta que los envía, y Alice y Bob solo aceptan datos simulados.

Manejar el teléfono desde la Mac, por adb:

```bash
adb shell uiautomator dump /sdcard/ui.xml && adb shell cat /sdcard/ui.xml | grep -o 'text="[^"]*"'   # textos en pantalla
adb shell input tap <x> <y>                                         # tocar (las coordenadas salen de bounds="..." del mismo XML)
adb exec-out screencap -p > pantalla.png                            # captura
adb shell dumpsys jobscheduler | grep "JOB .*fittracker"            # id de la tarea de segundo plano
adb shell cmd jobscheduler run -f -n androidx.work.systemjobscheduler com.fittracker.mobile <id>   # correrla ya
```

Chrome del teléfono se inspecciona con `adb forward tcp:9222 localabstract:chrome_devtools_remote` (protocolo DevTools en `http://127.0.0.1:9222`).

## Usar sin cable (Tailscale)

La web y la API se abren por HTTPS desde el teléfono, en casa o afuera, sin abrir puertos de la Mac ([ADR 0011](docs/adr/0011-acceso-sin-cable-por-tailscale.md)). Solo entran los dispositivos de tu tailnet.

Una sola vez:

1. Instalar Tailscale en la Mac y en el teléfono, con la misma cuenta.
2. En la consola de administración de Tailscale, activar **MagicDNS**, **HTTPS Certificates** y **Serve**.
3. Crear `.env` en la raíz (lo lee Compose; ver `.env.example`) con `PUBLIC_HOST=<mac>.<tailnet>.ts.net` y aplicarlo con `docker compose up -d`.
4. Crear `apps/mobile/.env.local` (ver `apps/mobile/.env.example`) con `EXPO_PUBLIC_API_URL=https://<mac>.<tailnet>.ts.net:8443` y reinstalar la app con `pnpm --filter @fit-tracker/mobile install:phone`: la URL queda fija al compilar.

```bash
pnpm remote:up       # web en https://<mac>.<tailnet>.ts.net y API en el puerto 8443
pnpm remote:status   # qué se está publicando
pnpm remote:down     # deja de publicar (borra toda la configuración de serve)
```

Queda publicado aunque se reinicie la Mac, hasta `pnpm remote:down`. Si `tailscale` no está en el `PATH`, los scripts usan el de la app de macOS. Desde el teléfono, la web solo ofrece el login con contraseña: Alice y Bob entran solo en la Mac.

Si la Mac está dormida o apagada, el teléfono guarda lo que lee y lo envía en el próximo intento. Sin `EXPO_PUBLIC_API_URL` la app vuelve al USB: `adb reverse tcp:3000 tcp:3000`.

## En Railway

La imagen `production` del [Dockerfile](Dockerfile) corre la API con la web ya compilada en el mismo origen (change `railway-deploy`). Es la última etapa, así que Railway la usa sin configurar nada. Probarla en la Mac:

```bash
docker build --target production -t fit-tracker-prod .
```

Variables del servicio en Railway (`NODE_ENV`, `HOST` y `WEB_ROOT` ya vienen en la imagen; `PORT` lo pone Railway):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | la del Postgres del proyecto (`${{Postgres.DATABASE_URL}}`) |
| `AUTH_MODE` | `password` |
| `PUBLIC_HOST` | el dominio del servicio, p. ej. `fit-tracker-production.up.railway.app` |
| `PUBLIC_ORIGIN` | el mismo con `https://` adelante |

Healthcheck: `/health/ready`. Migraciones, con la misma imagen y el OK de Santiago: `node dist/apps/api/src/db/cli.js migrate`. Cuentas: `node dist/apps/api/src/auth/accounts-cli.js create <usuario> "<nombre>"` (pide la contraseña).

Respaldos: en Hobby Railway no crea ninguno (el programa automático y PITR piden Pro), así que la única copia es la nuestra. `pnpm db:backup:railway:weekly` instala un LaunchAgent que copia todos los domingos a las 12:00 a `~/Backups/fit-tracker` y guarda 8 semanas (si la Mac está dormida corre al despertar; si está apagada, esa semana se saltea; log en `backup.log` de esa carpeta). Antes de cada migración, a mano: `pnpm db:backup:railway` la deja en `backups/` (corre `pg_dump` dentro del contenedor por `railway ssh`, sin contraseñas), y `pnpm db:restore:check [archivo]` la restaura en un PostgreSQL 18 descartable y compara las filas con Railway. Contiene datos de salud: nunca a git.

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

Las pruebas de integración pueden correr en un PostgreSQL descartable, sin tocar la base de desarrollo:

```bash
docker run -d --rm --name ft-itest -e POSTGRES_USER=t -e POSTGRES_PASSWORD=t -p 55432:5432 postgres:17
TEST_DATABASE_SERVER=postgres://t:t@127.0.0.1:55432 pnpm test:integration
docker stop ft-itest
```

## Si algo falla

| Síntoma                     | Causa probable                                             |
| --------------------------- | ---------------------------------------------------------- |
| `env file ... not found`    | Falta `apps/api/.env`                                      |
| La API no queda `healthy`   | `docker compose logs api`: suele ser una variable inválida |
| Error 500 en una base nueva | Falta `pnpm db:migrate:local`                              |
| Alice o Bob no existen      | Falta `pnpm db:seed:local`                                 |
| Demasiados intentos         | Esperar 15 minutos o usar `pnpm user:password`             |
| `port is already allocated` | Otra API, web o PostgreSQL usa el 3000, 5173 o 5434        |
| La API o la web no ven un cambio de `packages/contracts` | `docker compose restart api web` (no releen el contrato solas) |
| Error 500 en todo después de cambiar una entidad | Falta aplicar su migración: `pnpm db:migrate:local` |
| El segundo plano no corre (Ajustes → «Última» no avanza) | La app estaba en pantalla: `expo-background-task` pospone 15 min cada turno que llega con la app abierta. `adb logcat -d \| grep BackgroundTask` muestra «App is in the foreground» o «Task successfully finished» |
