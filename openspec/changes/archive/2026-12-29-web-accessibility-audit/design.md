## Context

Maestro §11 (Web): "Accesibilidad (contraste, etiquetas, navegación teclado y alternativas textuales a gráficos)". Objetivo: WCAG 2.1 AA.

## Método

- Web y API del worktree contra una base PostgreSQL descartable, con Alice y `pnpm simulate alice --days 7`. Recorrido con el MCP de Playwright (no `@playwright/test`).
- Contraste calculado desde los estilos computados (`getComputedStyle`), componiendo los fondos y la opacidad de los ancestros: todo texto (incluido el de los ejes SVG) contra 4,5:1 (3:1 si es grande) y las marcas de los gráficos y bordes de controles contra 3:1. En claro y oscuro (`prefers-color-scheme`; el tema elegido usa los mismos tokens).
- Teclado: recorrido completo con Tab, foco visible (`outline` computado), menús y gráficos con Esc.
- Nombres y estructura: árbol de accesibilidad (`ariaSnapshot`), títulos, landmarks, `lang`.
- Reflow a 390 y 320 px (equivale a 400 % de zoom sobre 1280 px), espaciado de texto (1.4.12) y tamaño de los objetivos táctiles.

## Hallazgos

| # | Criterio | Dónde | Severidad | Arreglo |
|---|---|---|---|---|
| 1 | 1.4.10 Reflow | Día a 320 px: la tarjeta "Base de HRV" con "Insuficiente" (1,5 rem) ensanchaba la grilla de dos columnas y aparecía scroll horizontal | Alta | `repeat(2, minmax(0, 1fr))` y `overflow-wrap: break-word; hyphens: auto` en `dd` |
| 2 | 1.4.10 Reflow | Encabezado a 320 px: `flex-wrap: nowrap` dejaba el menú de cuenta cortado fuera de la pantalla | Alta | El encabezado envuelve con `justify-content: flex-end`: a 390 px sigue en una línea; a 320 px la cuenta baja a su línea, a la derecha (el menú sigue anclado a la derecha) |
| 3 | 2.1.1 / 2.4.3 Teclado | Menú de cuenta (`details`): Esc no lo cerraba | Media | Esc lo cierra y devuelve el foco al `summary` |
| 4 | 1.4.13 Contenido al pasar el puntero o con foco | Lectura (tooltip) de los gráficos: tapa parte del gráfico y no había cómo ocultarla sin mover el puntero o el foco | Media | Esc la oculta, con el foco en el gráfico o con el puntero encima (escucha en `window` solo mientras se muestra) |
| 5 | 2.5.3 Etiqueta en el nombre | Tabla "Día por día": botón visible "lun 21" con `aria-label` "Ver el lunes 21 de diciembre" | Media | `aria-label` "lun 21: ver el lunes 21 de diciembre" |
| 6 | 1.3.1 Información y relaciones | "Sincronización": cada pulsera era un `h3` sin `h2` propio, y quedaba anidado bajo el último `h2` ("Sueño" o "Día por día") | Baja | El nombre pasa a `strong` |
| 7 | 4.1.2 / 2.4.6 Nombre | Login: el `label` envolvía el botón "Mostrar" y el campo se llamaba "Contraseña Mostrar" | Baja | El botón sale del `label`; el campo se llama "Contraseña" |
| 8 | 4.1.2 Nombre | Menú de cuenta: el ▾ de `::after` entraba al nombre ("Alice (dev) ▾") | Baja | `content: '▾' / ''` (texto alternativo vacío) |
| 9 | 1.3.5 Propósito de la entrada | Perfil: año de nacimiento y sexo sin `autocomplete` | Baja | `autocomplete="bday-year"` y `"sex"`; altura y peso no tienen token |

### Revisado sin fallas

- **Contraste de texto**: todo el texto pasa en claro y oscuro, incluidos ejes SVG, leyendas, `caption`, tooltips, avisos y errores (`.error` sobre página, tarjeta y menú). El único texto por debajo es "›" deshabilitado (3,38:1), exento por estar inactivo.
- **Contraste no textual**: barras de pasos 4,13:1 (claro) / 6,83:1 (oscuro), línea y punto de FC 4,55 / 6,16, etapas de sueño 5,61 / 6,15, bordes de controles 3,92–4,17 / 4,63–6,13, foco (`--action`, 2 px) visible en todo control.
- **Teclado**: orden de tabulación lógico (tema, cuenta, filtros, gráficos, "Ver como tabla", sincronización, perfil); los gráficos son `role="slider"` con flechas, Inicio/Fin y RePág/AvPág, y `aria-valuetext` con la lectura.
- **Alternativas textuales**: cada gráfico tiene nombre y una tabla equivalente ("Ver como tabla", "Total por etapa", "Día por día").
- **Mensajes**: carga en `role="status"` siempre presente; errores en `role="alert"`; éxitos de perfil y borrado en `role="status"`.
- **Idioma y título**: `lang="es"`, título "Fit Tracker".
- **Espaciado de texto (1.4.12)** a 390 px: sin recortes ni desborde.
- **Objetivos táctiles**: controles de 40 × 40 px o más; el único menor es el enlace "Sueño" dentro del texto de una tarjeta (exento).
- **Movimiento**: no hay animaciones ni transiciones; `prefers-reduced-motion` no aplica.

### Observaciones sin cambio

- **Sombra "Sin datos" (1,19:1 claro, 1,28:1 oscuro) y línea base del eje (1,78 / 2,07)**: por debajo de 3:1, pero no son necesarias para entender el dato: lo ausente también se dice en texto ("Sin datos" en las tablas y en la lectura del cursor), y los valores están en las etiquetas de los ejes. Subirlas cambiaría el diseño de los gráficos (app-design); queda para una revisión de diseño si hace falta.
- **Borde del aviso de datos simulados** (1,68:1 en claro): decorativo; el texto "⚠ Datos simulados…" lleva el mensaje.
- **`header` dentro de `main`**: no hay landmark `banner`. No es falla AA (los títulos permiten saltar bloques, 2.4.1); se puede sacar a futuro si se reorganiza el layout.
- **Botón "Mostrar"/"Ocultar" con `aria-pressed`**: cambia el texto y además informa el estado; redundante pero correcto. Se mantuvo lo decidido en `password-visibility`.
- **Opacidad 0,5 mientras recarga** (`.stale`): baja el contraste por un instante con `aria-busy`; transitorio.
- **Borrar mis datos usa `window.prompt`**: diálogo nativo, accesible por teclado y lector.
- **Lector de pantalla real** (VoiceOver/NVDA): no se probó; se verificó el árbol de accesibilidad de Chromium.

## Decisiones

- **Sin pruebas unitarias nuevas**: los cambios son de marcado, CSS y dos manejadores de Esc de una línea en componentes React; la web no tiene pruebas de componentes (solo de `.ts` puros) y no se agregan dependencias para tenerlas. Se verificaron con Playwright.
