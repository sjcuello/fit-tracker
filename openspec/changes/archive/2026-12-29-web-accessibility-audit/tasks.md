## 1. Auditoría

- [x] 1.1 Web y API del worktree contra una base descartable, con Alice y 7 días simulados
- [x] 1.2 Contraste (texto y gráficos) en claro y oscuro, desde estilos computados
- [x] 1.3 Teclado, foco visible, nombres, títulos, landmarks, `lang`, mensajes
- [x] 1.4 Reflow a 390 y 320 px, espaciado de texto, objetivos táctiles, movimiento
- [x] 1.5 Tabla de hallazgos en `design.md`

## 2. Arreglos

- [x] 2.1 Reflow: encabezado que envuelve y tarjetas que no ensanchan la grilla (`style.css`)
- [x] 2.2 Esc cierra el menú de cuenta y devuelve el foco (`App.tsx`)
- [x] 2.3 Esc oculta la lectura de los gráficos (`Chart.tsx`)
- [x] 2.4 Nombres: contraseña fuera del botón, ▾ fuera del nombre, botón de día con el texto visible (`App.tsx`, `style.css`, `PeriodView.tsx`)
- [x] 2.5 Pulseras de "Sincronización" sin `h3` suelto (`SyncSection.tsx`)
- [x] 2.6 `autocomplete` en el perfil (`ProfileSection.tsx`)

## 3. Verificación

- [x] 3.1 Re-chequeo con Playwright de cada arreglo
- [x] 3.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate web-accessibility-audit`
- [x] 3.3 Prueba con un lector de pantalla real (VoiceOver), a cargo de Santiago: hecha, sin problemas (2026-12-29, según Santiago)
