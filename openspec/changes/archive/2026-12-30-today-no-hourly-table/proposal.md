## Why

Desde `today-calories-chart` y `today-stress-spo2-charts`, pasos, calorías, FC, estrés y SpO2 tienen su gráfico por hora en Hoy. La tabla plegada "Por hora" repetía pasos y FC hora por hora. Lo de lo guardado que tenía adentro era un total de minutos (dato de diagnóstico) y el último dato, que ya está en el encabezado. Santiago aprobó sacarla (30/12). Fase 4 (UX diaria, maestro §11).

## What Changes

- Hoy deja de tener la tabla "Por hora" y el resumen de lo guardado que tenía adentro.
- Para el lector de pantalla no se pierde nada: cada gráfico se lee con su descripción.
- Para ver cuántos minutos hay guardados queda Diagnóstico.

## Impact

- `apps/mobile/DayScreen.tsx`: se sacan la tabla, sus estilos y la importación de `Disclosure`.
- Spec `today-screen`: "Detalle por grupos" sin la tabla. Después de archivar, sacar "y la tabla por hora plegada" del Purpose.
