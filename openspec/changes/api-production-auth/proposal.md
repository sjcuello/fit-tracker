## Why

La Fase 5 del maestro (§13, §12: "el artefacto de prod debe negarse a arrancar con dev auth habilitado") necesita una API que pueda correr en producción. Hoy `AUTH_MODE` solo admite `dev`, y `dev` no arranca con `NODE_ENV=production`: no hay modo válido. Además, detrás de CloudFront (ADR 0013, propuesto) la API ve el `Host` de la Function URL y no el público, así que los chequeos de `Host`/`Origin` de `local-login.ts` rechazarían el login de la web y del teléfono. Es uno de los tres cambios locales que el ADR 0013 pide antes de tocar AWS.

## What Changes

- `AUTH_MODE=password`: solo el login con contraseña y sus sesiones, escuche donde escuche la API. La ruta `POST /v1/auth/dev/login` no se monta, un token de desarrollo firmado da 401, y `token:dev` y `db:seed` (usuarios sintéticos) se niegan. `AUTH_DEV_SECRET` pasa a ser obligatorio solo en `dev`. `dev` sigue sin arrancar con `NODE_ENV=production`; una combinación inválida corta el arranque nombrando la variable.
- `PUBLIC_ORIGIN`: lista de orígenes HTTPS separados por coma. Un pedido cuyo `Origin` está en la lista pasa el chequeo de origen (login con cookie y escrituras con cookie) y el de nombre (login), sin importar el `Host`; la cookie lleva `Secure`. No se confía en `X-Forwarded-*`.
- En `password`, un login sin `Origin` (el teléfono, que no lo manda) pasa aunque el `Host` no sea conocido: el DNS rebinding necesita una página, y una página siempre manda `Origin` en un POST.
- Sin variables nuevas todo queda igual: web en `localhost:5173`, Tailscale con `PUBLIC_HOST` (ADR 0011), Alice y Bob en `dev`.
- La web, si la API no tiene la ruta de desarrollo (404), explica que está en modo `password` en vez de "La API respondió 404". Los botones siguen ocultos fuera de loopback.
- Fuera de alcance: el encabezado secreto que CloudFront agregaría (ADR 0013), límite de intentos por IP, cualquier recurso de AWS.

## Capabilities

### New Capabilities

- Ninguna.

### Modified Capabilities

- `api-identity`: modo de autenticación de producción y arranque que falla ante combinaciones inválidas.
- `dev-login`: no existe en modo `password`.
- `password-login`: chequeo de origen con `PUBLIC_ORIGIN` y login detrás de un proxy.

## Impact

- `apps/api/src/config.ts`, `app.module.ts`, `auth/local-login.ts`, `auth/auth.controller.ts`, `auth/auth.guard.ts`, `auth/identity.ts`, `auth/dev-token-cli.ts`, `db/cli.ts`.
- `apps/web/src/App.tsx` (mensaje ante 404 de la ruta de desarrollo).
- Pruebas: `apps/api/test/config.test.ts`, `local-login.test.ts` (nueva), `password-mode.itest.ts` (nueva).
- Docs: `apps/api/.env.example`, ADR 0009 y ADR 0013 (líneas de actualización).
- Sin dependencias nuevas ni migraciones.
