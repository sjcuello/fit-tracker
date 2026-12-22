## Why

Los entrenamientos de la pulsera ya se leen, guardan y suben (`workout-screens`, `workout-details`, `workout-types`), pero en la app son una línea de texto por entrenamiento al fondo de Historial: no se ve la semana de un vistazo ni el detalle de un día. El maestro §11 (Mobile, punto 4 "Entrenamiento": sesiones registradas, FC y duración si están disponibles) prevé una sección propia; este change la arma en la app móvil (Fase 4, cola de UX sobre datos ya disponibles).

## What Changes

- Cuarta pestaña abajo, entre Historial y Ajustes, con la pantalla "Entrenamientos": arriba un gráfico de barras de los últimos 7 días locales (minutos de entrenamiento por día) y abajo el detalle de los entrenamientos del día elegido.
- Se elige un día tocando su barra; por defecto, hoy. Cada barra es un botón accesible con su texto (día, minutos, cantidad).
- Detalle por entrenamiento: tipo (`workoutName`), inicio–fin, duración, kcal, pasos, distancia y FC mínima–máxima, cada uno "Sin datos" si la pulsera no lo dio; y una curva de FC por minuto sacada de `minute_metrics` entre el inicio y el fin, solo si hay minutos con FC en ese rango.
- Historial deja de listar cada entrenamiento: queda una tarjeta con la cantidad y los minutos del período que abre la pestaña nueva.
- Todo sale de la base local del teléfono (offline-first). Sin cambios en la API, el contrato, el esquema SQLite ni la pulsera. Nada **BREAKING**.
- Web: fuera de alcance (ya tiene `WorkoutsView`); se recomienda un change aparte si hace falta la misma vista.

## Capabilities

### New Capabilities
- `app-workouts-tab`: pestaña de entrenamientos de la app: gráfico de 7 días, selección de día, detalle por entrenamiento, curva de FC por minuto y estados vacíos.

### Modified Capabilities
- `workout-screens`: el entrenamiento leído aparece en la pestaña Entrenamientos de la app (ya no como lista en Historial).

## Impact

- `apps/mobile`: `Root.tsx` (pestaña, botón atrás), pantalla nueva, `History.tsx` (la tarjeta de entrenamientos pasa a resumen), y el `DayChart` de `DayScreen.tsx` reutilizado con marcas de eje propias.
- `packages/storage`: lectura de entrenamientos de un rango y agrupación por día local, con prueba unitaria (la app móvil no tiene pruebas propias).
- Reutiliza `readHeartRate` (spans de 1 minuto), `workoutName`/`workoutDuration`/`workoutDistance` de `packages/contracts` y el kit de `ui.tsx`. Sin dependencias nuevas, sin migraciones.
- Comunidad: nada que reutilizar para la UI (`docs/REUSE_MATRIX.md` cubre protocolo, no pantallas); los códigos de tipo ya vienen de la tabla de Gadgetbridge.
- Hardware: no escribe a la pulsera. Ver la pantalla con entrenamientos reales necesita el moto g84 con la base cifrada real (manejo por adb permitido); si no está, queda `blocked/unverified` y en el emulador solo se ven los estados vacíos. Si la Band 10 guarda FC por minuto durante un entrenamiento está sin probar: la curva solo aparece si hay datos.
