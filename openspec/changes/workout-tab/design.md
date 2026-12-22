## Context

Ver `proposal.md` (Why). Hoy la app lee los entrenamientos de la tabla local `workouts` (`History.tsx`, `loadDays`) y los muestra con `workoutText`. Las pestañas son estado simple en `Root.tsx` (`TABS`, `BACK`), sin librería de navegación; cambiar de pestaña remonta la pantalla, así que recarga sola. Los gráficos de Hoy (`DayChart`, `HeartChart`, `StepsChart` en `DayScreen.tsx`) son `View`s con columnas, sin librería de gráficos, con un `accessibilityLabel` que resume el gráfico. Valores confirmados en la Band 10 (`docs/DEVICE_CAPABILITIES.md`, fila Workouts, `experimental`): `calories_raw` en kcal, `distance_raw` en metros, tipos 2 y 140. La FC promedio del entrenamiento no llega en los totales que leemos.

## Goals / Non-Goals

**Goals:** ver la semana de entrenamiento de un vistazo y el detalle de un día, con lo que la pulsera dio y nada inventado; accesible por lector de pantalla.

**Non-Goals:** web; leer de la API; FC promedio o zonas de FC calculadas (sería interpretar); entrenamientos en vivo; editar o borrar entrenamientos; más de 7 días (para eso está Historial → Mes).

## Decisions

### 1. Qué grafica: minutos de entrenamiento por día

Una barra por día local (los últimos 7, hoy a la derecha), altura = suma de `duration_seconds` de los entrenamientos que empezaron ese día, escala de 0 al día con más minutos. Es la medida que la pulsera da siempre y la que se entiende sin unidades raras.

- Si un entrenamiento del día no trae duración, la barra suma los que sí la traen y el día se marca con "!" (incompleto), como el "!" de Historial. Nunca se usa `end_at − start_at` como duración: la pulsera descuenta pausas, y sería inventar.
- Día sin entrenamientos: sin barra, texto "Sin entrenamientos". No es gris de "sin datos": la pulsera informa sesiones, no tramos medidos; no hay forma de distinguir "no entrenó" de "la pulsera no se leyó" salvo por la última lectura, que ya muestra Hoy.

Alternativas descartadas:
- **kcal por día**: es estimación de la pulsera y un entrenamiento quieto (pesas) da muy pocas; útil, pero como dato del detalle, no como eje.
- **Cantidad de entrenamientos**: casi siempre 0 o 1; el gráfico no dice nada.
- **Barras apiladas por tipo**: hay más de 100 tipos y un color por tipo no se sostiene ni es accesible.
- **Selector minutos/kcal** (`Segmented`): fácil de agregar después si Santiago lo pide; hoy es una opción sin pedido.

### 2. Elegir el día

Cada columna es un `Pressable` (`accessibilityRole="button"`, `accessibilityState.selected`) con su etiqueta: "lunes 21: 32 min, 2 entrenamientos" o "lunes 21: sin entrenamientos". Por defecto, hoy. La columna elegida va en `colors.action`; las demás en `colors.text2`, así no hace falta un color nuevo en el tema (que se mantiene a mano igual que la web). Debajo de cada barra, la inicial y el número del día. Con 7 columnas en un teléfono de ~360 dp cada una mide ~45 dp de ancho por el alto del gráfico, suficiente como objetivo táctil. Un entrenamiento pertenece al día local de su `start_at`, igual que en `GET /v1/workouts`.

### 3. Detalle del día

Una `Card` por entrenamiento, ordenados por inicio: título `workoutName`, "14:50 a 15:08", y filas Duración, Calorías, Pasos, Distancia, FC mín–máx con "Sin datos" para cada `NULL`. Encabezado del día: total de minutos y cantidad. Nota al pie: "Lo que informa la pulsera."

**Curva de FC por minuto**: `readHeartRate(db, deviceId, source, start_at, end_at, 60_000)` ya devuelve mín/máx por tramo omitiendo los tramos sin FC. Si devuelve al menos un tramo, se dibuja con `DayChart` (que pasa a recibir sus marcas de eje; hoy tiene "00…24" fijo) con las horas de inicio y fin como marcas, y cada minuto sin FC en gris de "sin datos". Si no hay ninguno: "FC por minuto: Sin datos". Se rotula como "FC por minuto" para no confundirla con el mín–máx del entrenamiento, que viene de otro registro de la pulsera y puede no coincidir. Es lectura local, sin escrituras a la pulsera. Si la Band 10 guarda FC por minuto durante un entrenamiento está sin probar (en un día normal mide ~170 minutos de 1440).

Alternativa descartada: pedir a la pulsera el detalle de muestras del entrenamiento (Gadgetbridge lo hace con otro comando): es protocolo nuevo, fuera de este change.

### 4. Datos y dónde vive la lógica

`packages/storage` suma `readWorkouts(db, deviceId, source, from, to)` (la consulta que hoy está en `History.tsx`) y una función pura `workoutDays(workouts, dayStarts)` que agrupa por día y suma minutos con la marca de incompleto. Van en storage porque ahí corren las pruebas (`node:test`); la app no tiene pruebas. Los límites de día los calcula la app como en Historial (medianoche local del teléfono). Ambas pantallas usan `readWorkouts`; `WorkoutRow` y `workoutText` dejan de estar en `History.tsx`.

### 5. Pestaña

`Tab` suma `'workouts'`, en `TABS` entre Historial y Ajustes, y `BACK.workouts = 'today'`. Rótulo de la pestaña: **"Ejercicio"** (un rótulo de 14 px como "Entrenamientos" no entra en ~90 dp por pestaña); el título de la pantalla sí dice "Entrenamientos".

### 6. Historial

La lista por entrenamiento pasa a ser una tarjeta "Entrenamientos: N en el período, X min" (mismas reglas de incompleto) que al tocarla abre la pestaña. Así Mes sigue mostrando el total de 30 días sin duplicar el detalle.

### 7. Web

No entra. La web ya tiene `WorkoutsView` (tabla). Recomendación: un change aparte que reuse `workoutDays` si se quiere el mismo gráfico; no es trivial (otra pantalla, otro `Chart`, pruebas con Playwright).

## Risks / Trade-offs

- [La Band 10 no guarda FC por minuto mientras entrena] → la curva no aparece y dice "Sin datos"; se registra lo visto en `DEVICE_CAPABILITIES.md`.
- [FC por minuto y mín–máx del entrenamiento no coinciden] → rótulos separados, sin reconciliar valores.
- [Zona horaria del teléfono distinta de `America/Argentina/Cordoba`] → mismo criterio que Historial (zona del teléfono), dicho en la nota al pie.
- [Cuatro pestañas en pantallas de 320 dp] → rótulo corto; verificar en el moto g84 con fuente grande del sistema.

## Migration Plan

Sin migraciones ni cambios de contrato. Rollback: revertir el change.

## Open Questions

- Rótulo de la pestaña ("Ejercicio" por defecto; "Entrenos" u otro) y su posición: se cambia en una línea.
- Si Santiago prefiere conservar la lista completa en Historial además de la pestaña: es volver a renderizar `workoutText`, sin tocar el resto.
