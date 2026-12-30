## Why

Santiago pidió (29/12) "rachas de cumplimiento de objetivos en la sección de Historial", y después precisó: rachas de ejercicio, de calorías quemadas en el día (no solo en los entrenamientos) y de pasos totales del día. Desde `band-goals` y `tabs-goals-today` la app conoce los objetivos de la pulsera y Hoy muestra el avance del día, pero Historial no dice si los días anteriores llegaron al objetivo.

**Origen en el maestro.** No está en el roadmap. El maestro deja la "gamificación" fuera del MVP, "agregar solo si hay necesidad real" (§1). La necesidad la plantea el dueño, y el change la acota a un número y una tira de días por objetivo, sin medallas, premios, notificaciones ni puntajes. Encaja en la Fase 4 (métricas y UX diaria, maestro §11 y §15).

**Spec de Ejercicio.** `app-workouts-tab` decía "sin metas, … rachas ni premios". Santiago la dio por vieja (29/12): se saca "rachas" de esas dos frases. Ejercicio no muestra rachas: viven en Historial.

## What Changes

Una tarjeta "Rachas" arriba en Historial, entre el selector Semana/Mes y los promedios:

```
Rachas
┌───────────────────────────────────────┐
│ Ejercicio            2 días   mejor 3 │
│ ● ○ ● ● ▫ ● ◌                         │
│ Calorías             4 días   mejor 4 │
│ Pasos                0 días   mejor 1 │
└───────────────────────────────────────┘
● cumplido  ○ no cumplido  ▫ sin datos (gris)  ◌ hoy, en curso (más claro)
(vacío) antes de conocer el objetivo
```

- Una racha por objetivo, con la racha actual, la mejor y una tira de puntos del período (7 o 30). Solo aparece un objetivo que la app conoce. Sin ninguno, la tarjeta dice "Cargá tus objetivos ›" y abre Objetivos.
- La app empieza a guardar el **historial de objetivos** (valor y desde cuándo) en el teléfono.
- La regla de la racha es una función pura en `packages/algorithms`, con test.

## Decisiones (Santiago, 29/12)

1. **Una racha por objetivo**: ejercicio, calorías y pasos. De pie queda afuera: la app no tiene ese avance.
2. **Qué se mide**:
   - Ejercicio: los minutos de los entrenamientos que empezaron ese día, contra el objetivo de ejercicio. No es el anillo de la pulsera, que también cuenta movimiento fuera de un entrenamiento (la pulsera no lo manda). Un entrenamiento sin duración deja el día sin dato.
   - Calorías: el total del día que ya muestra Historial, contra el objetivo en kcal.
   - Pasos: el total del día, contra el objetivo de pasos.
3. **Desde cuándo**: desde el primer objetivo conocido (29/12). El objetivo actual no se aplica hacia atrás. El historial se guarda en el setting local `band.goals.history` (`{ kind: [{ value, at }] }`), sembrado con `band.goals`, escrito solo en `saveGoals`. Sin migración ni sincronización.
4. **Día sin datos pausa** la racha: no suma ni corta, y se ve gris (ausente ≠ 0). Hoy suma si ya se cumplió y nunca corta. Un día con datos parciales se evalúa con lo que hay.
5. **Objetivo cambiado en el día**: rige el último fijado antes de la medianoche local que cierra el día.
6. **Período vs racha**: la racha y la mejor se calculan sobre todo lo guardado desde el primer objetivo (hasta un año); la tira muestra solo el período.
7. **Tira de puntos**, no colores en el gráfico de pasos. Sin marcas en las filas de "Días".

## Cambio posterior (30/12)

Santiago no quiso la tira de puntos ("no me gustan los circulitos azules"): la tarjeta queda con la racha actual y la mejor por objetivo. El mockup y la decisión 7 de arriba quedan como historia.

## Fuera de alcance

- Rachas en Ejercicio, Hoy o la web. Medallas, premios, notificaciones o puntajes.
- Racha de de pie.
- Sincronizar objetivos con el backend.
- Objetivos anteriores al 29/12.

## Impact

- `packages/algorithms`: `goalAt` y `goalStreaks` con test.
- `apps/mobile/band.ts`: `storedGoalHistory` y `saveGoals` agrega al historial.
- `apps/mobile/History.tsx`: tarjeta Rachas; lee días desde el primer objetivo, con minutos de entrenamiento por día.
- `apps/mobile/Root.tsx`: Objetivos se abre desde Historial y vuelve a Historial.
- Specs: `history-screen` (rachas), `band-goals` (historial de objetivos), `app-workouts-tab` (sin "rachas" en las dos frases).
- Sin migraciones, contratos ni API. No es **BREAKING**.
- **`unverified`**: que el anillo de calorías de la Band 10 mida el mismo total del día que Historial. Se compara mirando la pulsera al final de un día.
