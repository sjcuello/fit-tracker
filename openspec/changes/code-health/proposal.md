## Why

La auditoría del 30/12 (`/ponytail-audit` sobre todo el repo) no encontró errores graves en el núcleo de datos, pero sí siete puntos que ya costaron tiempo o lo van a costar:

- El registro de Diagnóstico vive solo en memoria. El 30/12, al reinstalar la app (16:31) y al forzar su cierre (17:05), se borró todo lo anterior. La prueba de 24 h en segundo plano (maestro §6, "Métrica de fiabilidad") y "cerrar desde recientes" (`band-live-link` 2.5–2.7) dependen justamente de ese registro.
- La lógica de qué entrenamiento avisar, arreglada el mismo día (`band-live-workout` 2.4 y 2.5), solo se probó en el teléfono: `apps/mobile` no tiene tests, y el maestro §14.1 pide tests unitarios de ventanas y tiempos.
- `apps/mobile/band.ts` hace ocho cosas en 940 líneas, y mezcla experimentos que escriben en la pulsera con la lectura, que es de solo lectura (maestro §3.1: un solo dueño de la conexión, operaciones claras).
- Leer y guardar ajustes está escrito cinco veces, y la versión genérica vive en el módulo del clima.
- La cuenta de días y semanas se repite en cuatro lugares sin test.
- `apps/mobile/App.tsx` es la pantalla de Diagnóstico.
- El panel de la web mezcla rutas, dispositivo, tema y carga de datos en 400 líneas.

No es una fase del maestro: es mantenimiento de lo ya construido en las Fases 1 a 4, para que las pruebas físicas que faltan dejen evidencia y para que los próximos cambios no rompan reglas repetidas.

## What Changes

1. **Registro de Diagnóstico persistente**: las líneas se guardan en la base local cifrada, con fecha y hora, y vuelven al abrir la app. Se guardan las de los últimos 3 días, hasta 5000 líneas. "Limpiar" las borra también de la base, y cerrar sesión también. Es el único cambio que se ve.
2. **Entrenamientos a avisar como función pura**: qué entrenamientos terminados avisar, dada la última hora avisada, pasa a `packages/storage`, con test. La app solo la llama.
3. **`band.ts` partido por tarea**: los experimentos que escriben en la pulsera (RRI, acelerómetro, apagar el estrés) van a su propio módulo, y la conexión permanente a otro. Sin cambio de comportamiento.
4. **Un solo par para leer y guardar ajustes**, en `packages/storage`; la app lo ata a su base. Se borran las copias de `weather.ts`, `theme.ts`, `syncDay.ts` y `health-export.ts`. Las claves y el formato guardado no cambian.
5. **Días y semanas locales en un solo módulo** de `packages/storage`, con test: inicio del día, sumar días, lunes de la semana. Lo usan Historial, Ejercicio, el selector de días y la exportación. Sin cambio de comportamiento.
6. **`App.tsx` pasa a llamarse `Diagnostic.tsx`.**
7. **Web**: la ruta y el tema del panel salen a dos hooks. Sin cambio de comportamiento.

Nada es **BREAKING**: el esquema local suma una tabla nueva y no toca las existentes; el contrato `/v1` y `packages/contracts` no cambian.

Fuera de este change: `band-live-workout` no tiene specs ni `design.md` y no valida; se resuelve en ese change.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `diagnostics-screen`: el requisito "Registro por operación" suma que el registro sobrevive a un reinicio de la app, con fecha y por un tiempo acotado.

Los puntos 2 a 7 no cambian comportamiento observable: no llevan delta de spec.

## Impact

- **Código**: `apps/mobile` (`log.ts`, `band.ts` y sus dos módulos nuevos, `weather.ts`, `theme.ts`, `syncDay.ts`, `localDatabase.ts`, `DayPicker.tsx`, `Workouts.tsx`, `History.tsx`, `ExportScreen.tsx`, `App.tsx` → `Diagnostic.tsx`, `Root.tsx`), `packages/storage` (migración local nueva, `settings.ts`, `local-days.ts`, `workouts.ts`, `health-export.ts`, `period-export.ts`) y `apps/web/src/App.tsx`.
- **Esquema local (SQLite)**: una migración que agrega la tabla del registro. Corre sola al abrir la app, como las anteriores; no toca PostgreSQL ni pide migrar la API.
- **Privacidad**: el registro puede tener valores de salud (solo en líneas de Diagnóstico, como hoy) y nunca claves, tokens ni MAC completas. Queda en la base cifrada del teléfono, por 3 días como máximo, y no entra en "Exportar datos".
- **Hardware**: verificar en el moto g84 que el registro sobrevive a forzar el cierre y que la lectura, los entrenamientos y la conexión permanente siguen igual después de partir `band.ts`. No escribe en la pulsera más allá de lo que ya hacen las acciones existentes. Sin el teléfono, esa verificación queda `blocked/unverified`.
- **Reutilización**: no aplica; es código propio. `docs/REUSE_MATRIX.md` no cambia.
