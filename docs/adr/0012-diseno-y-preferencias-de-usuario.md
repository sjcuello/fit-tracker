# ADR 0012 — Lenguaje visual común y preferencias de usuario en la API

- **Estado**: aceptado (2026-12-20, pedido por Santiago).
- **Contexto**: la app y la web se ven distintas y ninguna recuerda el tema. Santiago pidió un diseño moderno y limpio, con modo oscuro opcional recordado por usuario en todas las plataformas. Detalle en `openspec/changes/app-design/design.md`.

## Decisión

- Las preferencias de usuario viven en la API (`users`, `GET/PUT /v1/me/preferences`); la primera es `theme` (`system`, `light`, `dark`). Cada cliente guarda una copia local para arrancar sin red; al leer la del servidor, gana esa.
- Un único juego de tokens (tabla en el `design.md` del change), implementado dos veces: variables CSS en la web y un objeto TypeScript en la app. Sin paquete compartido ni librerías de UI o navegación.
- La app abre en "Hoy" con pestañas; el diagnóstico pasa a Ajustes.

## Alternativas descartadas

- **Preferencia solo local**: no se recuerda entre la web y la app, que es lo pedido.
- **Tema dentro de `/v1/me`**: cambiaría el contrato de exportación (`schemaVersion`) por un dato que no es de salud.
- **Paquete de tokens compartido o librería de UI**: más piezas para dos consumidores; se revisa si aparece un tercero (iOS nativo, otra app).

## Consecuencias

- Migración nueva en `users`; la exportación no incluye preferencias por ahora.
- Los tokens duplicados se mantienen a mano contra la tabla.
