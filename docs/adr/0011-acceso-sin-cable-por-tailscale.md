# ADR 0011 — Acceso sin cable a la API local por Tailscale

- **Estado**: aceptado (2026-12-20, Tailscale autorizado por Santiago).
- **Contexto**: el teléfono llega a la API de la Mac solo por USB (`adb reverse`, ADR 0007). El paso 4 del orden de `PROGRESS.md` pide usarlo sin cable con HTTPS, antes de la nube. Abrir los puertos al Wi-Fi expone el login sin contraseña y, sin TLS, la contraseña, el token y los datos de salud (ADR 0009, 0010). Plan y opciones: `docs/research/2026-12-20-https-wifi.md`.

## Decisión

- La API y la web se alcanzan por `https://<máquina>.<tailnet>.ts.net` con `tailscale serve`, solo dentro del tailnet: la web en el puerto 443 y la API en el 8443. Compose sigue publicando todo en `127.0.0.1`.
- El certificado es de Let's Encrypt y lo pide la Mac; Tailscale no ve las claves. El nombre de la máquina es neutro porque queda en Certificate Transparency.
- `PUBLIC_HOST` (en `.env` de la raíz, lo lee Compose) es ese nombre. La API acepta el login con contraseña por loopback o por `PUBLIC_HOST`, y por ese nombre la cookie lleva `Secure`. Vite acepta `PUBLIC_HOST` en `allowedHosts`.
- El login sin contraseña (Alice, Bob) sigue solo para pedidos locales: `Host` de loopback y ningún encabezado de proxy (`Forwarded`, `X-Forwarded-*`, `Tailscale-*`).
- La URL de la API en el teléfono sale de `EXPO_PUBLIC_API_URL` al empaquetar; vacía, el USB (`http://127.0.0.1:3000`).
- La web se adapta al ancho de un teléfono.
- Meli entra después, con su propia decisión (paso 5 del orden).

## Alternativas descartadas

- **HTTP en la LAN**: datos de salud y contraseña en claro.
- **CA propia con mkcert en la LAN**: sin terceros, pero solo en casa, con puertos abiertos al Wi-Fi y un config plugin para Android.
- **Túneles públicos (Cloudflare Tunnel, ngrok, Funnel)**: el proveedor ve los datos o la API queda en Internet.
- **WireGuard propio**: puerto abierto a Internet y más mantenimiento, sin ventaja sobre Tailscale.
- **Esperar a la Fase 5**: la nube necesita su propia autorización y proveedor de identidad.

## Consecuencias

- Tailscale es un tercero autorizado: ve metadatos (dispositivos, IPs, cuenta), no el contenido.
- Afuera de casa funciona solo si la Mac está despierta; si no, la app guarda y reintenta (ADR 0006).
- `PUBLISHED_ON_LOOPBACK` ya no alcanza como garantía: con un proxy en la Mac, loopback no significa "nadie más". Por eso el login sin contraseña rechaza los encabezados de proxy.
- Verificado el 2026-12-20: `tailscale serve` conserva el `Host` del tailnet (con su puerto) y agrega `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto` y `Tailscale-User-*`. Si una versión futura dejara de mandarlos, habría que revisar el login sin contraseña.
- La web oculta el login sin contraseña fuera de la Mac, porque la API lo rechaza por cualquier otro nombre.
- iOS usa la app Tailscale y el mismo nombre; ATS queda conforme por ser una CA pública.
- Actualiza ADR 0007 (puertos y login sin contraseña), 0009 (Wi-Fi y cookie `Secure`) y 0010 (destino de los datos).
