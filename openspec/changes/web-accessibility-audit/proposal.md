## Why

El maestro (§11, Web) pide una web accesible: contraste, etiquetas, navegación por teclado y alternativas textuales a los gráficos. La web nunca se auditó contra WCAG 2.1 AA (PROGRESS lo lista como pendiente).

## What Changes

- Auditoría WCAG 2.1 AA de `apps/web` en tema claro y oscuro, a 1280 px, 390 px y 320 px: login, Día, Semana, Mes, sueño, perfil, sincronización, menú de cuenta, exportar, borrar y mensajes de error. Hallazgos en `design.md`.
- Correcciones chicas, sin rediseño ni dependencias nuevas:
  - La página ya no se desborda a 320 px (reflow): el encabezado pasa a dos líneas y las tarjetas cortan palabras largas.
  - Esc cierra el menú de cuenta y devuelve el foco a su botón.
  - Esc oculta la lectura de un gráfico (puntero o teclado), que tapa parte del gráfico.
  - El nombre accesible de la contraseña es solo "Contraseña" (antes incluía "Mostrar"); el ▾ del menú de cuenta ya no forma parte del nombre.
  - Los botones de día de la tabla "Día por día" tienen un nombre que empieza con el texto visible.
  - Los nombres de pulsera en "Sincronización" dejan de ser `h3` sueltos bajo el último `h2` de la página.
  - Perfil: `autocomplete` `bday-year` y `sex` (propósito del campo).

## Capabilities

### New Capabilities
- `web-accessibility`: la web cumple WCAG 2.1 AA en lo auditado.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/web`: `App.tsx`, `Chart.tsx`, `PeriodView.tsx`, `ProfileSection.tsx`, `SyncSection.tsx`, `style.css`.
- Sin cambios en API, app móvil, contratos ni base.
