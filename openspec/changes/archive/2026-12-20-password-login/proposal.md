## Why

Maestro §12: cada persona entra con su cuenta y ve solo lo suyo. Hasta ahora solo existían usuarios inventados sin contraseña.

## What Changes

- Cuentas creadas desde la terminal, login, sesiones revocables y límite de intentos en la API (migración `0003`).
- Login y cierre de sesión en la web y en el teléfono.
- Los datos del teléfono quedan ligados a la cuenta que los envió primero.
- Fuera de alcance: **enviar datos reales**, Wi-Fi y HTTPS, registro abierto, recuperación por correo, proveedor de la nube.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `password-login`: cuentas con contraseña y sesiones.

### Modified Capabilities

(ninguna en `openspec/specs`; amplía `local-api`, `web-dashboard` y `mobile-sync-simulated`, todavía sin archivar)

## Impact

- `apps/api/src/auth`, `apps/web`, `apps/mobile`, `packages/contracts`, `packages/storage`, `infra/db/migrations`.
- Sin dependencias externas nuevas.
