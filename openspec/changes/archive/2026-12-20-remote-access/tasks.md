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

- [x] 3.1 Tailscale 1.106.7 en la Mac (paquete firmado por Tailscale Inc. y notarizado) y en el moto g84, misma cuenta; MagicDNS, HTTPS Certificates y Serve activados por Santiago
- [x] 3.2 Detrás de `tailscale serve` llegan el `Host` del tailnet con su puerto, `X-Forwarded-For` (reemplaza el del cliente), `X-Forwarded-Host`, `X-Forwarded-Proto: https` y `Tailscale-User-*`: el diseño se sostiene
- [x] 3.3 `PUBLIC_HOST` en `.env`, `docker compose up -d`, `tailscale serve --bg 5173` y `tailscale serve --bg --https=8443 3000`; 3000, 5173 y 5432 siguen solo en `127.0.0.1`; el login sin contraseña da 401 por los dos nombres
- [x] 3.4 App con `EXPO_PUBLIC_API_URL` en `apps/mobile/.env.local` y sin `adb reverse`: "Actualizar" envió por Wi-Fi y por datos móviles (Wi-Fi apagado), y el segundo plano envió solo; sin duplicados en PostgreSQL
- [x] 3.5 Web desde el Chrome del teléfono: carga por el nombre del tailnet, sin desborde, y solo ofrece el login con contraseña (Alice y Bob solo en la Mac)
- [x] 3.6 Entrar a la web desde el teléfono con la contraseña (la escribe Santiago) y recorrer Día, Semana y Mes — 2026-12-20, Chrome del moto g84 por `https://macbook-pro.tail20f051.ts.net`: Santiago no recordaba la contraseña y autorizó a la sesión a ponerle una nueva (`pnpm user:password santiago`, generada al azar, se la pasó en el chat) y a escribirla; entró, sin los botones de Alice y Bob (fuera de la Mac). Día (FC en 18 de 21 horas), Semana ("1 día incompleto": el sábado) y Mes con sus datos reales. El cambio de contraseña cerró la sesión de la app, que lo avisó ("La sesión venció") y volvió a entrar y enviar. La primera carga en Chrome falló con `ERR_CERT_VERIFIER_CHANGED` y anduvo al recargar
