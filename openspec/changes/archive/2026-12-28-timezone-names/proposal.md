## Why

En Railway (change `railway-deploy`), Tendencias respondía 500: `GET /v1/metrics/daily` falla con `time zone "America/Cordoba" not recognized`. La cuenta de Santiago tiene guardada esa zona: `accounts-cli` guardaba `resolvedOptions().timeZone`, y ICU convierte `America/Argentina/Cordoba` en el alias viejo `America/Cordoba`. El PostgreSQL de Railway (18.7 sobre Debian 13) ya no trae esos alias (están en `tzdata-legacy`); el de la Mac (Alpine) sí, por eso ahí andaba. Solo `metrics.service.ts` usa la zona del usuario con `AT TIME ZONE`.

## What Changes

- `accounts-cli create` guarda el nombre IANA tal como se escribe, validado con `Intl`, y sin argumento usa `America/Argentina/Cordoba` (la zona del proyecto) en vez de la del sistema.
- Datos, con autorización de Santiago: `UPDATE users SET timezone = 'America/Argentina/Cordoba' WHERE timezone = 'America/Cordoba'` en Railway y en la Mac.
- Fuera de alcance: `sleep_sessions.timezone` también tiene alias viejos que manda el teléfono (`America/Cordoba`, `America/Buenos_Aires`); hoy ninguna consulta los usa con `AT TIME ZONE`. Queda anotado para otro change.

## Capabilities

### New Capabilities

- Ninguna.

### Modified Capabilities

- `password-login`: las cuentas nuevas guardan el nombre IANA completo de la zona.

## Impact

- `apps/api/src/auth/accounts-cli.ts`.
- Una fila de `users` en Railway y una en la Mac.
