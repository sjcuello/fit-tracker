## Why

Con el diseño nuevo (`app-design`, archivado) la app y la web ya se ven bien, pero usarlas todos los días todavía cuesta: en la app hay que tocar "Actualizar" cada vez, desde Historial no se puede abrir un día y el sueño es solo un número; en la web hay que entender "Pulsera" y "Fuente" para ver lo propio, y el sueño queda al final de la página. Santiago pidió (2026-12-20) que la app y la web "queden usables".

## What Changes

- **App, Hoy**: al abrir la app o volver a ella, lee la pulsera sola si la última lectura tiene más de 15 minutos (sin pedir permisos ni mostrar errores como alerta); "tirar para actualizar" hace lo mismo que el botón.
- **App, Hoy**: la tarjeta de sueño muestra la proporción de etapas (profundo, liviano, REM, despierto) con su duración, desde la base local.
- **App, Historial**: tocar un día abre Hoy en esa fecha.
- **Web, vista diaria**: tarjeta de sueño (duración y puntaje) en la fila de resumen, que lleva a la sección Sueño.
- **Web, controles**: sin selector de pulsera ni de fuente cuando hay una sola pulsera; con varias, los nombres repetidos se distinguen.
- **Web**: la tarjeta de FC mínima y máxima no parte la unidad en otra línea.
- Fuera de alcance: datos nuevos de la pulsera, escrituras a la pulsera, cambios en la API o en el esquema, dependencias nuevas.

## Capabilities

### New Capabilities

- `daily-use`: lo que hace falta para usar la app y la web todos los días sin pasos de más.

### Modified Capabilities

- Ninguna en datos: lectura, envío y API siguen igual.

## Impact

- `apps/mobile` (`DayScreen.tsx`, `History.tsx`, `Root.tsx`), `apps/web` (`App.tsx`, `DayView.tsx`, `style.css`).
- La lectura automática usa la misma función que "Actualizar" (`readPairedBand`, solo lecturas) y su guarda de "una a la vez", así que no choca con el segundo plano.
