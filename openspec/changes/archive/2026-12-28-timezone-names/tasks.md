## 1. Cambio

- [x] 1.1 `accounts-cli create` guarda el nombre IANA como se escribe, con `America/Argentina/Cordoba` por defecto
- [x] 1.2 Con autorización de Santiago: `UPDATE users SET timezone = 'America/Argentina/Cordoba' WHERE timezone = 'America/Cordoba'` en Railway y en la Mac (2026-12-28: Mac por el agente, Railway por Santiago con `railway connect Postgres`)

## 2. Verificación

- [x] 2.1 Causa reproducida en Railway: `time zone "America/Cordoba" not recognized`; la consulta con `America/Argentina/Cordoba` da los mismos 7 días en PostgreSQL 17 y 18
- [x] 2.2 `pnpm typecheck`, `pnpm lint` y `openspec validate timezone-names`
- [x] 2.3 Tendencias responde 200 en https://fit-tracker-prod.up.railway.app
