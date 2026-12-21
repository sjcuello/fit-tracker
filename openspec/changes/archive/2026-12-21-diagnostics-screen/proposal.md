## Why

Santiago dice que "Diagnóstico y registro en vivo" se ve muy mal y es confuso (21/12). Hoy la pantalla:

- usa los `Button` nativos de Android: azules, en mayúsculas y amontonados, distintos del resto de la app, que usa `Screen`, `Card` y `Action` de `ui.tsx`;
- mezcla en la misma fila acciones de solo lectura con acciones que escriben en la pulsera, como Vincular, FC, SpO2 o estrés;
- lista cualquier equipo Bluetooth cercano, auriculares incluidos;
- vuelca en el registro una lista plana de cientos de líneas, como las 26 líneas de capacidades en cada conexión, sin separar una operación de otra ni marcar los errores.

## What Changes

- **Misma estética que el resto de la app**, con `Screen`, `Card`, `Action`, `Pill` y `Label`.
- **Bloques claros:**
  1. **Pulsera:** la elegida, su estado (batería, última lectura) y el botón Escanear. Por defecto solo muestra pulseras Huawei, con la opción "mostrar todos".
  2. **Leer (no cambia nada):** Reconectar, LinkParams y Autoprueba cripto.
  3. **Cambiar la pulsera:** Vincular, Configuración inicial, FC, SpO2, Calibrar estrés y Desactivar estrés. Cada uno lleva su aviso de que escribe en la pulsera y mantiene su confirmación.
  4. **Registro:** agrupado por operación.
- **Operación en curso visible:** qué se está haciendo y, en la calibración, el tiempo que falta. Los botones se bloquean mientras tanto, como hoy.
- **Registro legible:**
  - cada operación con su título y su hora;
  - los errores en rojo;
  - las capacidades resumidas en una línea que se despliega;
  - botón "Limpiar".

## Capabilities

### New Capabilities
- `diagnostics-screen`: una pantalla de Diagnóstico ordenada, que separa lectura de escritura y tiene un registro legible.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/mobile/App.tsx` (la pantalla), `apps/mobile/log.ts` (entradas con operación y nivel) y quizás `ui.tsx`.
- Sin dependencias nuevas. No cambia ningún comando a la pulsera.
