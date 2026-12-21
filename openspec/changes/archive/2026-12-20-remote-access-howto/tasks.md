## 1. Implementación

- [x] 1.1 README: sección "Usar sin cable (Tailscale)"
- [x] 1.2 `.env.example` de la raíz: bloques para `.env` (Compose) y `.env.local` (pulsera)
- [x] 1.3 `apps/mobile/.env.example` con `EXPO_PUBLIC_API_URL` (no lo ignora `.gitignore`)
- [x] 1.4 Scripts `remote:up`, `remote:down` y `remote:status` con la ruta de la app de macOS como respaldo

## 2. Verificación

- [x] 2.1 `pnpm lint`, `openspec validate remote-access-howto` y `package.json` parsea
- [x] 2.2 Correr `pnpm remote:status`, `remote:down` y `remote:up` en la Mac (2026-12-20, con autorización de Santiago: `down` deja "No serve config", `up` vuelve a publicar 443→5173 y 8443→3000, web y API responden 200)
