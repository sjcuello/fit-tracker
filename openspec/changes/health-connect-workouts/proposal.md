## Why

Santiago quiere que los entrenamientos y el resto de los datos de la pulsera aparezcan en Google Health y en las otras apps que leen Health Connect, como pasa con Garmin o Gadgetbridge. Hoy se quedan en nuestra app, la API y la web. En Android, "Google Health" del lado del teléfono es **Health Connect**: viene con el sistema desde Android 14, y las Google Fit APIs terminan a fines de 2026.

**Fuera del maestro**: §53 deja "integración con Strava/Health Connect/HealthKit como destino" fuera del MVP, "solo si hay necesidad real". La necesidad ahora existe (pedido de Santiago, 2026-12-30). La entrada a alcance se decide en el ADR 0015 (`docs/adr/0015-health-connect.md`), y cambiar el maestro §53 es la tarea 0.1. Cumple las reglas de datos sensibles del maestro §12 (consentimiento informado, el dueño controla qué se comparte) y la de Android primero con iOS por adaptadores (ADR 0003).

## What Changes

Se entrega por iteraciones, en este orden. Cada una tiene sus requisitos y su prueba en el teléfono, y no se empieza la siguiente hasta cerrar la anterior:

1. **Base y entrenamientos**:
   - interruptor apagado por defecto, con texto de consentimiento y diálogo de confirmación;
   - permisos de Android;
   - escritura de cada entrenamiento como sesión de ejercicio, con su tipo y nombre, más FC por minuto, kcal y distancia del entrenamiento;
   - historial completo en tandas de hasta 1000 registros;
   - escritura después de cada lectura de la pulsera, también en segundo plano;
   - "Quitar de Health Connect".
2. **Actividad del día**: pasos, kcal activas y distancia del día en tramos de 15 min. Desde acá, kcal y distancia salen solo de los tramos (sin doble conteo).
3. **FC y SpO₂ del día**: FC de todo el día en tramos de una hora y cada medición de SpO₂.
4. **Sueño**: cada noche como sesión de sueño con sus etapas.
5. **iPhone (Meli)**: lo mismo en Apple Salud detrás del mismo puerto. Queda **blocked** hasta que Santiago autorice instalar en iPhone; se abre un change propio.

Lo que no se escribe, por falta de tipo en Health Connect o de evidencia:
- estrés (no hay tipo);
- HRV (`avgHrv` no es un RMSSD propio);
- respiración y FC en reposo (sin `supported` en `DEVICE_CAPABILITIES.md`);
- puntaje de sueño (no hay tipo);
- metabolismo basal (es un cálculo nuestro, no una medición).

No se lee nada de Health Connect: va en una sola dirección.

Sin **BREAKING**: no cambia `packages/contracts`, ni `/v1`, ni el esquema de SQLite o PostgreSQL. El progreso se guarda en `local_settings`.

## Capabilities

### New Capabilities
- `app-health-connect`: exportar a Health Connect, en una sola dirección, los datos medidos por la pulsera del teléfono: consentimiento, permisos, upsert idempotente, historial, escritura después de cada lectura, tipos, quitar lo escrito y métricas excluidas.

### Modified Capabilities
- `app-settings`: activar Health Connect pide confirmación (comparte datos con otras apps) y usa el interruptor común, deshabilitado con motivo si el sistema no lo permite.

## Impact

- **Código**:
  - módulo local nuevo `apps/mobile/modules/health-connect` (Kotlin, Android), como `modules/huawei-ble`;
  - config plugin local para el manifest;
  - correspondencia de tipos pura en `packages/contracts`, junto a `workoutName`;
  - lectura de lo que hay que exportar en `packages/storage`;
  - enganche después de `saveWorkouts` en `apps/mobile/band.ts` y en la tarea de `apps/mobile/background.ts`;
  - fila y pantalla nuevas en Ajustes (Tus datos).
- **Dependencias** (aprobadas por Santiago el 2026-12-30): `androidx.health.connect:connect-client` (Google, Apache-2.0) y `expo-build-properties` para subir minSdk de 24 a 26. Se descarta `react-native-health-connect`; el motivo está en `design.md`.
- **Reutilización** (fila nueva en `docs/REUSE_MATRIX.md`):
  - la correspondencia de códigos de actividad Huawei → tipo de Health Connect es la de Gadgetbridge (`HuaweiWorkoutGbParser`, `WorkoutSyncerUtils.kt`, AGPLv3). Se toman solo los números, como en `workout-types`;
  - las entradas del manifest siguen el plugin de `react-native-health-connect` (MIT);
  - se escribe código nuevo para lo que falta: el puente con nuestra base cifrada y nuestras revisiones.
- **Privacidad**: Health Connect guarda en el teléfono, pero las apps que la persona autorice (Google Health, Strava, etc.) y el backup de Health Connect pueden copiar los datos a sus nubes. Santiago aceptó que así sea (2026-12-30). El texto de consentimiento lo dice.
- **Hardware y autorizaciones**:
  - todas las pruebas son en el moto g84 (Android 15) y quedan `blocked/unverified` hasta hacerlas;
  - que el permiso funcione en una app instalada fuera de Play no está comprobado;
  - la iteración 5 necesita autorización para instalar en iPhone;
  - los entrenamientos siguen `experimental` en `DEVICE_CAPABILITIES.md`, así que lo exportado hereda ese estado.
