## 1. Implementación

- [x] 1.1 README: sección "Usar sin cable (Tailscale)"
- [x] 1.2 `.env.example` de la raíz: bloques para `.env` (Compose) y `.env.local` (pulsera)
- [x] 1.3 `apps/mobile/.env.example` con `EXPO_PUBLIC_API_URL` (no lo ignora `.gitignore`)
- [x] 1.4 Scripts `remote:up`, `remote:down` y `remote:status` con la ruta de la app de macOS como respaldo

## 2. Verificación

- [x] 2.1 `pnpm lint`, `openspec validate remote-access-howto` y `package.json` parsea
- [ ] 2.2 Correr `pnpm remote:status`, `remote:down` y `remote:up` en la Mac (lo hace Santiago; no se corrieron)
