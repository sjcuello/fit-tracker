## 1. Implementación

- [x] 1.1 Configuración: `AUTH_MODE` acepta `dev` y `password`; `AUTH_DEV_SECRET` obligatorio solo en `dev`; `PUBLIC_ORIGIN` como lista de orígenes HTTPS; `dev` sigue prohibido en `production`
- [x] 1.2 Modo `password`: solo `AuthController` montado, `IdentityVerifier` acepta solo sesiones; `token:dev` y `db:seed` se niegan
- [x] 1.3 Chequeos: `requireSameOrigin` y `requireKnownHost` aceptan `Origin` de `PUBLIC_ORIGIN`; en `password`, login sin `Origin`; cookie `Secure` también desde `PUBLIC_ORIGIN`; sin `X-Forwarded-*`
- [x] 1.4 Web: mensaje claro si la ruta de desarrollo responde 404
- [x] 1.5 Docs: `apps/api/.env.example`, actualización en ADR 0009 y línea en ADR 0013

## 2. Verificación

- [x] 2.1 Unitarias: configuración (`config.test.ts`) y chequeos de origen (`local-login.test.ts`)
- [x] 2.2 Integración en un PostgreSQL descartable (`password-mode.itest.ts`): ruta de desarrollo 404, token de desarrollo 401, teléfono y web detrás del proxy, otro origen 401; las pruebas existentes de `dev` y `PUBLIC_HOST` sin cambios
- [x] 2.3 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate api-production-auth`
- [x] 2.4 Probar en el stack local de Compose que `dev` sigue igual y que la web entra con contraseña — 2026-12-20: con el código nuevo y la config de siempre (`dev`), la web entra como Alice y el moto g84, con la sesión de contraseña de Santiago por Tailscale, guarda el tema en PostgreSQL (dark → system) y lee la pulsera. El modo `password` no se levantó en el stack (habría que cambiar `apps/api/.env`); lo cubren las 5 pruebas de integración de `password-mode.itest.ts`. Para que la API de Compose tomara el contrato nuevo hizo falta `docker compose restart api` (el `tsc --watch` no relee `packages/contracts`)
