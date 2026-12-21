## Contexto

Decisión y alternativas en el ADR 0011; opciones, riesgos y fuentes en `docs/research/2026-12-20-https-wifi.md`.

## Decisiones

- **Puertos del tailnet**: web en 443 (Vite ya lleva `/v1` a la API, mismo origen) y API en 8443 para la app, que así no depende del servidor de la web.
- **Login sin contraseña**: además del `Host` de loopback, ningún encabezado de proxy. Cubre el caso de que `tailscale serve` cambie el `Host` a loopback, que la documentación no aclara.
- **Cookie `Secure`** solo por `PUBLIC_HOST`: por loopback se sirve en http.
- **URL de la app al empaquetar** (`EXPO_PUBLIC_API_URL`): con un nombre estable alcanza; leerla en tiempo de ejecución (maestro §4.1) queda para cuando cambie seguido.
- **Responsive**: solo CSS; dos recuadros por fila bajo 480 px y celdas de tabla sin cortes de línea. Las tablas anchas se desplazan dentro de su tarjeta.

## Riesgos

- Qué `Host` y encabezados entrega `tailscale serve`: `unverified` hasta instalarlo (tarea 3.1).
- La Mac tiene que estar despierta para recibir; si no, la app guarda y reintenta.
