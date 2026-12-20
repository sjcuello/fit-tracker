## Why

La app del teléfono sigue siendo una pantalla de diagnóstico con botones del sistema: "Mis datos", lo que Santiago usa todos los días, queda un nivel más adentro. La web es prolija pero sigue otro estilo. Santiago pidió (2026-12-20) un diseño moderno y limpio, con modo oscuro opcional y la elección recordada por usuario en todas las plataformas.

## What Changes

- **Preferencia de tema por usuario** guardada en la API (`system`, `light`, `dark`; por defecto `system`), leída y escrita por la web y la app. Es la primera preferencia de usuario: queda el lugar para las siguientes.
- **Lenguaje visual común** para app y web: tokens de color, tipografía, espaciado y forma, en claro y oscuro, con contraste AA.
- **App rediseñada**: "Hoy" como pantalla de inicio, pestañas abajo (Hoy, Historial, Ajustes), recuadros grandes para pasos, FC y sueño, un único botón principal ("Actualizar") y el estado de envío siempre a la vista. El diagnóstico pasa a Ajustes.
- **Web alineada**: mismos tokens, selector de tema, encabezado compacto.
- Fuera de alcance: funciones nuevas de datos, iOS (ADR 0003), animaciones elaboradas, librerías de UI o de navegación.

## Capabilities

### New Capabilities

- `user-preferences`: preferencias por usuario en la API, empezando por el tema.
- `app-design`: lenguaje visual, modo oscuro y estructura de pantallas de la app y la web.

### Modified Capabilities

- Ninguna en comportamiento de datos: lectura, envío y vistas siguen igual; cambia la presentación.

## Impact

- `infra/db/migrations` (columna nueva en `users`), `packages/contracts`, `apps/api` (`/v1/me/preferences`), `apps/web`, `apps/mobile`.
- ADR 0012. Sin dependencias nuevas.
