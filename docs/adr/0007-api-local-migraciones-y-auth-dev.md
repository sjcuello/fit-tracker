# ADR 0007 — API local: migraciones, autenticación de desarrollo y validación

- **Estado**: aceptado (2026-12-19, plan aprobado por Santiago).
- **Contexto**: la Fase 1 (maestro §15) necesita una API NestJS con PostgreSQL 17 local. El maestro pide SQL canónico con un único runner por entorno (§4.3), identidad desde un token verificado y un modo dev que no pueda llegar a producción (§12), y no duplicar modelos (§3.3).

## Decisión

### Migraciones

`infra/db/migrations/*.sql`, aplicadas por un runner propio (`apps/api/src/db/migrate.ts`) solo por comando explícito, nunca al arrancar la API. Cada archivo corre una vez en su transacción; un advisory lock evita dos corridas superpuestas; un checksum detecta un archivo modificado después de aplicado. TypeORM solo mapea (`synchronize: false`).

Descartados: migraciones de TypeORM (atan el esquema al ORM; el maestro pide SQL) y herramientas como dbmate o node-pg-migrate (otra dependencia para algo que entra en un archivo). Si la nube exige otro mecanismo, usa los mismos `.sql` y este runner no corre ahí.

Límite: una sentencia que no admite transacción (`CREATE INDEX CONCURRENTLY`) no entra en este runner.

### Autenticación

- Puerto `IdentityVerifier`; un guard global exige token en todo salvo `/health`.
- Modo `dev`: JWT HS256 con secreto local, emisor, audiencia y vencimiento de 1 hora como máximo. `AUTH_MODE` y `NODE_ENV` no tienen valor por defecto y la combinación `production` + `dev` no arranca.
- El usuario local se busca por emisor + sujeto. Un token válido sin usuario provisto es 401: no hay registro automático.
- El proveedor de la nube (Fase 5) es otra implementación del puerto, con su propio ADR.

### Validación y errores

- Los esquemas de `packages/contracts` validan (`ZodPipe`) y generan el OpenAPI. Reemplaza a `class-validator`, que obligaría a escribir cada contrato dos veces.
- Los servicios lanzan errores de dominio; un único filtro los traduce a `{ code, message, requestId, issues? }`. Ni la respuesta ni el log incluyen valores recibidos ni el mensaje del driver.

### Ejecución

La API corre en la Mac, en `127.0.0.1:3000`; PostgreSQL en Docker, en `127.0.0.1:5434` (5432 queda libre para otros proyectos). Nada queda expuesto a la red. Se compila con `tsc` porque los decoradores de Nest no corren con el type stripping de Node.

## Consecuencias

- Registrar un dispositivo es idempotente y el id lo pone el teléfono. Un id de otro usuario da 409: revela que existe, pero es un UUID aleatorio y la respuesta no trae datos.
- La contraseña de `docker-compose.yml` es pública a propósito: solo sirve para la base local con datos sintéticos.

## Actualización 2026-12-20: todo en Compose

- `docker compose up -d --build` levanta PostgreSQL, API y web. Correr la API y la web directo en la Mac sigue siendo posible, con esos contenedores detenidos.
- Los puertos se publican solo en `127.0.0.1`. El maestro §4.1 propone abrirlos a la red local; queda para cuando haya un login real. El teléfono llega por USB con `adb reverse`.
- Dentro del contenedor la API escucha en `0.0.0.0`, lo que apagaría el login sin contraseña. `PUBLISHED_ON_LOOPBACK=true` lo habilita y solo lo define Compose: **si se abre el puerto hay que quitarlo**. El control del `Host` sigue activo.
- Una sola imagen de desarrollo, con usuario sin privilegios. No hay imagen de producción: la nube usa Lambda y archivos estáticos, y la API no arranca en producción con login de desarrollo.
- `.dockerignore` es una lista de lo permitido: ni `.env` ni `.research` llegan a la imagen.
- Las migraciones siguen siendo un comando explícito.

## Actualización 2026-12-20: Tailscale (ADR 0011)

- Los puertos siguen en `127.0.0.1`; `tailscale serve` los lleva al tailnet con HTTPS.
- El login sin contraseña exige además que el pedido no traiga encabezados de proxy: detrás de `tailscale serve`, loopback no significa "solo esta Mac".
