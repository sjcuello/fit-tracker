## Why

Los rediseños del 29/12 (pestañas, encabezado de Hoy, Objetivos, rachas) quedaron sin revisar con lector de pantalla. Santiago pidió (30/12) hacer esa revisión. Es la verificación pendiente de `tabs-goals-today`, `today-header-compact` y `history-goal-streaks`, Fase 4 (UX diaria, maestro §11).

## Cómo se revisó

Desde la Mac, por adb, con el árbol de accesibilidad de cada pantalla (`uiautomator dump`): lo que TalkBack enfoca, con su nombre, su rol y su estado. Pantallas: Hoy, Objetivos, Historial (Semana), Ejercicio, Pulsera y Yo, en el moto g84 el 30/12. **No se escuchó TalkBack**: eso lo hace Santiago (`unverified` hasta entonces).

## Hallazgos y cambios

| Pantalla | Hallazgo | Cambio |
|---|---|---|
| Historial | Las casillas de promedio estaban `disabled`: TalkBack diría "desactivado" en cada número | Una casilla sin detalle es una vista de texto, no un botón |
| Objetivos | El campo de De pie se leía "Nuevo objetivo de de pie, en h" | "De pie: nuevo objetivo, en horas" (unidades dichas en palabras) |
| Objetivos | Cada objetivo eran cuatro paradas sueltas (nombre, anillo, valor, hora) | Una sola parada para el encabezado |
| Objetivos | − y + no decían el valor nuevo | Anuncian el valor ("310 kilocalorías"); los botones dicen "Calorías: bajar 10" |
| Hoy | "Objetivos de hoy" sin unidad de calorías | "Calorías: 15 de 321 kilocalorías" |
| Hoy | "Enviar" con un área de toque de unos 40 dp | 48 dp (`hitSlop` 16) |

Sin cambios (bien en el árbol): la tira de la semana y el calendario (días futuros desactivados, hoy seleccionado, el título dice que abre el mes), las pestañas (`tab` / `tablist`), la tarjeta Rachas, los gráficos, las filas de Días, Ejercicio, Pulsera y Yo.

## Fuera de alcance

- La web (tiene su propia spec, `web-accessibility`).
- Pantallas no rediseñadas el 29/12 (Diagnóstico, Vincular).

## Impact

- `apps/mobile/ui.tsx` (`Tiles`), `apps/mobile/Goals.tsx`, `apps/mobile/DayScreen.tsx`.
- Spec `app-design`: requisito nuevo de lector de pantalla. Spec `band-goals`: anuncio de − / +.
- Sin dependencias, migraciones ni API.
