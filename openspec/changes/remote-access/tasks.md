## 1. Implementación

- [x] 1.1 API: `PUBLIC_HOST`, login con contraseña por ese nombre con cookie `Secure`, login sin contraseña sin encabezados de proxy
- [x] 1.2 App: `EXPO_PUBLIC_API_URL` al empaquetar, USB por defecto
- [x] 1.3 Web: `allowedHosts` de Vite y CSS para teléfonos; Compose pasa `PUBLIC_HOST` a la API y la web
- [x] 1.4 ADR 0011 y actualizaciones de ADR 0007, 0009 y 0010

## 2. Verificación

- [x] 2.1 `pnpm lint`, typecheck, `pnpm test` y `pnpm test:integration` (3 pruebas nuevas en `public-host.itest.ts`)
- [x] 2.2 Web a 320 y 390 px con Playwright: Día, Semana y Mes sin desborde horizontal
- [x] 2.3 Stack de desarrollo: el login de Alice por la web sigue funcionando; con `X-Forwarded-For`, 401

## 3. Con Tailscale (los pasos de cuenta los hace Santiago)

- [ ] 3.1 Instalar Tailscale en la Mac y el moto g84 con la misma cuenta; activar MagicDNS y HTTPS Certificates
- [ ] 3.2 Ver qué `Host` y encabezados recibe la API detrás de `tailscale serve` (paso 3 del plan) y confirmar el diseño
- [ ] 3.3 `PUBLIC_HOST` en `.env`, `docker compose up -d`, `tailscale serve --bg 5173` y `tailscale serve --bg --https=8443 3000`; los puertos siguen en `127.0.0.1`
- [ ] 3.4 App con `EXPO_PUBLIC_API_URL=https://<nombre>:8443`, sin cable: envío por Wi-Fi y por datos móviles, sin duplicados
- [ ] 3.5 Web desde el teléfono: login con contraseña, cookie `Secure`, Día/Semana/Mes
