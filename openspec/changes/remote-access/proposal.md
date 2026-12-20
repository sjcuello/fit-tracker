## Why

Hoy el teléfono llega a la API solo por USB, y la web solo se abre en la Mac. El paso 4 del orden de `docs/PROGRESS.md` pide usarlos sin cable, con HTTPS, antes de la nube. Santiago autorizó Tailscale como tercero (2026-12-20).

## What Changes

- La API acepta el login con contraseña por el nombre del tailnet (`PUBLIC_HOST`), con cookie `Secure`; el login sin contraseña sigue solo local y rechaza lo que llegue por un proxy.
- La app toma la URL de la API de `EXPO_PUBLIC_API_URL` al empaquetar; sin ella, el USB.
- Vite acepta el nombre del tailnet; la web se adapta al ancho de un teléfono.
- Fuera de alcance: la cuenta de Meli (paso 5), la nube (Fase 5), límite de intentos por IP.

## Capabilities

### New Capabilities

- `remote-access`: usar la API y la web desde el teléfono por HTTPS, en casa y afuera, sin abrir puertos de la Mac.

### Modified Capabilities

- Ninguna: por USB y en la Mac todo sigue igual.

## Impact

- `apps/api` (`config.ts`, `auth/`), `apps/web` (`vite.config.ts`, `style.css`), `apps/mobile/api.ts`, `docker-compose.yml`, `.env.example`.
- Docs: ADR 0011 (nuevo) y actualizaciones de ADR 0007, 0009 y 0010.
- Sin dependencias nuevas en el repo ni migraciones. Tailscale se instala en la Mac y el teléfono (lo hace Santiago).
