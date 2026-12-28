## Why

Santiago eligió Railway Hobby para sacar fit-tracker de la Mac (`docs/research/2026-12-23-hosting.md`, ADR 0013, Fase 5 del maestro §13). Hoy el Dockerfile solo tiene imágenes de desarrollo (API con `tsc --watch`, ~436 MiB; web con el servidor de Vite) y nada sirve la web compilada. Para quedar dentro de los USD 5 incluidos hace falta una imagen chica y un solo servicio para API y web.

## What Changes

- Etapa `production` en el `Dockerfile`: instala, compila API y web una vez y corre `node dist/apps/api/src/main.js`, con `NODE_ENV=production`, `HOST=0.0.0.0` y `WEB_ROOT`. Lleva las migraciones SQL para correr el runner con la misma imagen. Es la última etapa, la que Railway construye por defecto.
- Variable opcional `WEB_ROOT` en la API: si está, sirve esa carpeta en el mismo origen (`useStaticAssets` de Nest, sin dependencias nuevas). La web usa rutas con `#`, así que no hace falta devolver `index.html` para otras rutas.
- La etapa `base` copia también `packages/algorithms/package.json`, y `.dockerignore` deja pasar `infra/db/migrations`.
- README: cómo construir la imagen y qué variables lleva en Railway.
- Fuera de este paso: crear el proyecto en Railway, migrar, crear cuentas, pasar los datos y apuntar la app (cada uno con autorización de Santiago).

## Capabilities

### New Capabilities

- `production-image`: imagen de producción con la API y la web en el mismo origen.

### Modified Capabilities

- Ninguna.

## Impact

- `Dockerfile`, `.dockerignore`, `apps/api/src/config.ts`, `apps/api/src/bootstrap.ts`, `README.md`.
- Sin cambios para el desarrollo: `docker compose` sigue usando las etapas `api` y `web`.
