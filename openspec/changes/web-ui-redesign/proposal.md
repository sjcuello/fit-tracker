## Why

La web funciona pero no parece un producto: la barra de arriba mezcla lo que usa una persona (día, semana, fecha) con herramientas de desarrollo (elegir pulsera y fuente, "Actualizar", usuarios simulados en el login), y la página es una sola columna larga de 960 px con tarjetas de tamaños distintos, números que se parten en dos líneas ("52 –\n106 lpm"), tablas sueltas debajo de los gráficos y Sincronización y Perfil como desplegables al pie. Santiago pidió repensar toda la interfaz (21/12).

## What Changes

- Nueva estructura de navegación: barra superior con secciones (**Hoy**, **Tendencias**, **Ajustes**) y el navegador de fecha propio de cada sección; el menú de cuenta solo con perfil, tema y salir.
- **Apartado Desarrollo** (`/desarrollo` o desde Ajustes, visible solo con `AUTH_MODE=dev`): pulsera, fuente, usuarios simulados, aviso de datos simulados y recarga manual. Nada de eso queda en la vista principal; con más de una pulsera real, la elección pasa a Ajustes.
- Rediseño visual de Hoy: fila de indicadores con tamaño uniforme (número grande, unidad chica, sin cortes), gráficos de FC y pasos en una grilla que aprovecha el ancho, sueño como tarjeta compacta con su hipnograma y el detalle (tablas, línea de base) plegado.
- Tendencias (semana y mes) con el mismo lenguaje visual; Ajustes reúne perfil, sincronización, exportar y borrar.
- Login limpio: los botones "Entrar como Alice/Bob" se mudan al apartado de desarrollo (en el login solo con `AUTH_MODE=dev`, en un bloque plegado y marcado).
- Sin cambios en la API ni en los datos: misma regla de ausente ≠ 0 y misma accesibilidad (las tablas alternativas siguen, plegadas).

## Capabilities

### New Capabilities
- `web-navigation`: secciones de la web, navegador de fecha y apartado de desarrollo separado de la vista de producto.

### Modified Capabilities
- `web-day-view`: el aviso de datos simulados se ve en todas las secciones.

## Impact

- `apps/web/src`: `App.tsx` (se parte en secciones), `DayView.tsx`, `PeriodView.tsx`, `SleepView.tsx`, `SyncSection.tsx`, `ProfileSection.tsx`, `style.css`; tests de `apps/web` que dependan de la estructura.
- Sin dependencias nuevas (sin router: la sección vive en el hash de la URL) y sin cambios en `apps/api`, `packages/contracts` ni la app móvil.
- Verificación con el MCP de Playwright en escritorio (1440 px) y teléfono (390 px), tema claro y oscuro.
