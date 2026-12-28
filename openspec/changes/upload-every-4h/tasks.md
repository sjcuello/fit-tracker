## 1. Cambio

- [x] 1.1 `UPLOAD_EVERY_MS` a 4 h y comentario `ponytail:` actualizado
- [x] 1.2 README, ADR 0013 y `docs/research/2026-12-23-hosting.md` dicen 4 h

## 2. Verificación

- [x] 2.1 `pnpm --filter @fit-tracker/storage test`, `pnpm typecheck`, `pnpm lint` y `openspec validate upload-every-4h`
- [ ] 2.2 En el moto g84: Ajustes dice "envía cada 4 h" y una corrida automática después de un envío deja "se agrupa, el próximo a las HH:MM" unas 4 h más tarde
