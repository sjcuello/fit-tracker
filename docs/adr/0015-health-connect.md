# ADR 0015 — Health Connect (y más adelante Apple Salud) como destino de los datos

- **Estado**: aceptado (2026-12-30). Propuesto el mismo día; aceptado al cerrar la prueba física de la iteración 1 (tarea 1.10 de `health-connect-workouts`, change `health-connect-accept`): un entrenamiento nuevo llegó a Health Connect con el teléfono bloqueado y la pantalla apagada.
- **Contexto**:
  - El maestro §53 deja "integración con Strava/Health Connect/HealthKit como destino" fuera del MVP, "solo si hay necesidad real". El §260 solo contempla Health Connect/HealthKit como fuente alternativa.
  - Santiago pidió (2026-12-30) que los entrenamientos y el resto de los datos de la pulsera lleguen a Google Health y a otras apps, como hacen Garmin y Gadgetbridge. Pidió también exportar todo lo posible, con el historial completo, y aceptó que esas apps copien los datos a sus nubes.
  - En Android eso es Health Connect: viene con Android 14+ y guarda en el dispositivo. Las Google Fit APIs terminan a fines de 2026, y la Google Health API es de servidor a servidor.
  - Fuentes: https://developer.android.com/health-and-fitness/health-connect/comparison-guide.md.txt y https://developers.google.com/health/release-notes
  - Huawei Health no escribe en Health Connect de forma nativa.
  - Meli usa iPhone; su equivalente es Apple Salud (HealthKit).

## Decisión

- **Alcance**: Health Connect pasa a estar en alcance como **destino**, en una sola dirección: la app escribe y nunca lee. Se cambia el maestro §53 (tarea 0.1 del change).
- **Qué se exporta**: solo lo medido por la pulsera del teléfono, con fuente `huawei_history`. Nunca datos simulados, del servidor ni de otra cuenta.
- **Consentimiento**:
  - apagado por defecto, por teléfono;
  - diálogo que dice que otras apps autorizadas y el backup de Health Connect pueden copiar los datos a sus nubes;
  - "Quitar de Health Connect" borra lo que escribió esta app.
  - Es la forma de cumplir el maestro §12 (consentimiento para compartir) y la regla de no enviar datos de salud a terceros sin autorización (`CLAUDE.md`). La app no se los manda a ningún tercero: los deja en Health Connect, y la persona decide qué app los lee.
- **Implementación Android**: un módulo Kotlin local con `androidx.health.connect:connect-client`. minSdk sube a 26 con `expo-build-properties`. Las reglas de escritura (identificadores, versiones, tramos, tandas) viven en TypeScript puro.
- **iOS**: Apple Salud va detrás del mismo puerto, en un change propio, cuando Santiago autorice instalar en iPhone (ADR 0003).
- **Por iteraciones**: entrenamientos, actividad del día, FC y SpO₂, sueño. Lo que no tiene tipo o evidencia (estrés, HRV, respiración, FC en reposo, puntaje de sueño, metabolismo basal) no se escribe hasta que un change nuevo traiga la evidencia.

## Alternativas descartadas

- **Google Fit APIs**: terminan a fines de 2026 y ya no aceptan altas nuevas.
- **Google Health API desde la API propia**: exige OAuth con la cuenta de Google, credenciales en el servidor y mandar datos a la nube de Google directamente desde nuestro backend. Es más exposición y más trabajo que dejarlos en el teléfono.
- **`react-native-health-connect`**: con Expo 58 solo sirve la rama 5.x, la 6.x pide RN 0.89, y expone mucho más de lo que hace falta. Detalle en el design del change.
- **No hacerlo**: es lo que pide el maestro mientras no haya necesidad. Ahora la hay.

## Consecuencias

- **Fuera de nuestro control**: una vez en Health Connect, los datos quedan bajo las reglas de las apps que la persona autorice, por ejemplo la cuenta de Google en Google Health. "Quitar" no borra esas copias. Se informa en el diálogo y en la política de privacidad que muestra Health Connect.
- **Dependencias nuevas**: `connect-client` (Apache-2.0) y `expo-build-properties`. minSdk 26 deja afuera los Android 7, que no usamos (el moto g84 tiene Android 15).
- **Distribución**: la app se instala fuera de Play. La declaración de tipos de datos de Play Console no aplica, pero el permiso en una instalación así hay que comprobarlo en el teléfono.
- **Dato heredado**: lo exportado hereda el estado de `docs/DEVICE_CAPABILITIES.md`. Los entrenamientos son `experimental`.
- **Sin migración**: no cambia el contrato `/v1` ni las bases. El progreso de la exportación vive en `local_settings`.
