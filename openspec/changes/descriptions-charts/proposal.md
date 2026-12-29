## Why

Hoy, Historial y Ajustes ya están ordenados, pero los textos y los gráficos todavía hablan como el código. Recorrido en el moto g84 el 29/12:

- **Ejercicio** se llama "Entrenamientos" en el título y "Ejercicio" en la pestaña.
- El gráfico de 12 semanas no tiene escala ni valores. Solo dice "12/10" y "esta semana"; no se sabe cuántos minutos es cada barra.
- "Minutos de intensidad" y "Carga de la semana" se explican con párrafos densos y jerga: OMS, TRIMP de Edwards, "minutos en cada zona × el número de la zona". Con 0 no se entiende si está bien o mal.
- El detalle de un entrenamiento:
  - "FC por minuto (de los minutos guardados; puede no llegar a la mínima y máxima de arriba)" es una nota técnica;
  - la barra de zonas es entera gris cuando todo cae debajo de la zona 1;
  - el párrafo de FC máxima estimada es largo;
  - "Pasos 0" y "Distancia 0,00 km" en un entrenamiento sin pasos parecen medidos.
- **Hoy**: algunos detalles son técnicos ("puntaje de la pulsera, mínimo y máximo · 29 mediciones", "FC en 17 de 17 horas").
- **Historial**: el sueño no tiene gráfico. Los pasos sí.

## What Changes

Después de revisar el código, dos cosas de la primera versión de esta propuesta se cambiaron:

- La spec de Ejercicio pide mostrar la referencia de la OMS como dato, sin metas. Por eso no van ni "20 de 150" con barra de progreso ni la línea "meta OMS" en el gráfico. Ese gráfico, además, mide minutos de entrenamiento, no de intensidad.
- Los gráficos de Hoy ya tenían escala, horas y descripción para TalkBack, así que no se tocan.

1. **Ejercicio**
   - El título pasa a "Ejercicio", igual que la pestaña.
   - El gráfico semanal suma arriba a la derecha su escala: "máx. 88 min".
   - Debajo del gráfico:
     - "Minutos de intensidad: N" y "La OMS sugiere 150 por semana";
     - después, la carga con su comparación;
     - al final, un plegable "¿Cómo se calcula?" con los moderados y vigorosos, los lpm de cada umbral, que solo cuentan minutos de entrenamientos, y la fórmula de la carga en palabras.
   - El texto de los círculos de cada día es más corto.
2. **Detalle de un entrenamiento**
   - La nota del gráfico queda en "FC por minuto".
   - Si todos los minutos con FC quedaron debajo de la zona 1, en vez de la barra gris y cinco "0 min" dice "Todo por debajo de la zona 1 (menos de 93 lpm): esfuerzo suave".
   - La FC máxima queda en una línea: "FC máxima 186 lpm, estimada por edad, puede errar unos 10 lpm".
   - Pasos y distancia en 0 quedan como están. Es lo que manda la pulsera, y la app no sabe qué tipos de entrenamiento los miden.
3. **Hoy**: textos de las tarjetas.
   - Sueño: "puntaje 84 de 100".
   - FC: "medida en 17 de 17 horas".
   - Estrés: "nivel según la pulsera".
4. **Historial**
   - Nuevo gráfico "Sueño por noche", con el mismo componente que el de pasos: una columna por día y gris cuando no hay sueño.
   - El lector de pantalla de los dos gráficos dice el máximo y qué día fue.

## Fuera de alcance

- La web (`apps/web`): va en `web-ui-redesign`.
- Cambiar los cálculos: solo cambia cómo se muestran.
- Lo que la pulsera no informa sigue ausente ("—"), nunca 0.

## Impact

- `apps/mobile/Workouts.tsx`, `DayScreen.tsx`, `History.tsx`.
- Specs: `app-workouts-tab`, `app-coverage` y `history-screen`.
