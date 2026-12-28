## 1. Cambio

- [x] 1.1 `UPLOAD_EVERY_MS` a 4 h y comentario `ponytail:` actualizado
- [x] 1.2 README, ADR 0013 y `docs/research/2026-12-23-hosting.md` dicen 4 h

## 2. Verificación

- [x] 2.1 `pnpm --filter @fit-tracker/storage test`, `pnpm typecheck`, `pnpm lint` y `openspec validate upload-every-4h`
- [x] 2.2 En el moto g84 (2026-12-28): Ajustes dice "envía cada 4 h"; después del envío de las 14:45, la lectura automática de las 15:12 dejó "Envío: se agrupa, el próximo a las 18:45"
