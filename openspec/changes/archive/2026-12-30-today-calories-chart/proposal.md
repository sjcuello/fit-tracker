## Why

En Hoy, la tarjeta "Calorías" tiene solo un número ("15 kcal · según la pulsera"), que en el día de hoy ya está en su dona. Ocupa una tarjeta sin agregar nada. La de Pasos, en cambio, muestra cuándo se movió Santiago en el día. Surgió en la revisión del 30/12, cuando Santiago preguntó qué más se podía mejorar. Fase 4 (UX diaria, maestro §11).

**Qué miden estas calorías.** A las 10:48 la pulsera llevaba 15 kcal en el día, y los días completos dan entre 120 y 400 kcal. Si incluyeran el metabolismo basal, a esa hora habría varios cientos. Todo indica que son **calorías de actividad**, las del anillo de movimiento (objetivo 321 kcal), y no el total quemado. Es `unverified`: falta la comparación con el anillo de la pulsera que ya está pendiente en `history-goal-streaks` (tarea 3.7).

## What Changes

- La tarjeta Calorías muestra un gráfico por hora igual al de pasos: una columna por hora con las kcal de esa hora y gris si la hora no tiene datos. Escala de 0 a la hora con más kcal.
- El detalle dice "según la pulsera · N horas con datos". "De actividad" se agrega solo si se confirma (abajo).
- La dona de calorías de arriba queda: Santiago la quiere como indicador y no le molesta la redundancia en pasos, kcal y ejercicios (30/12).
- **Si la comparación con el anillo confirma que son de actividad**, "kcal" pasa a decir "kcal de actividad" en Hoy, Historial y la web. Eso queda como tarea aparte, porque toca más pantallas.

## Decisión (Santiago, 30/12)

Gráfico propio en la tarjeta Calorías, con el mismo componente que el de pasos (`HourBars`).

## Impact

- `apps/mobile/DayScreen.tsx`: reutiliza `DayChart`/`StepsChart` con otro valor y color, sin componente nuevo si `StepsChart` se puede generalizar.
- Spec `day-calories`: requisito nuevo.
- Sin API, datos ni migraciones: las horas guardadas ya traen las calorías.
