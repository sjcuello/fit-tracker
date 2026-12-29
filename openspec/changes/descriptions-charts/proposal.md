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
- **Hoy**: algunos detalles son técnicos ("puntaje de la pulsera, mínimo y máximo · 29 mediciones", "FC en 17 de 17 horas"). El gráfico de FC solo marca mínimo y máximo, sin horas.
- **Historial**: el sueño no tiene gráfico. Los pasos sí.

## What Changes

1. **Ejercicio**
   - El título pasa a "Ejercicio", igual que la pestaña.
   - El gráfico semanal muestra los minutos de la semana elegida arriba y una línea de referencia de 150 min, con la etiqueta "meta OMS".
   - "Minutos de intensidad" pasa a "Minutos activos: 20 de 150 esta semana", con una barra de progreso. La explicación va a un "¿Qué cuenta?" plegable.
   - "Carga de la semana" pasa a una frase comparada con lo habitual ("más que tu promedio de 4 semanas" o "menos que…"). La fórmula queda en el plegable.
2. **Detalle de un entrenamiento**
   - Pasos y distancia en 0 se muestran como "—" cuando el tipo de entrenamiento no los mide. Si no se puede distinguir, se dejan como están y se anota.
   - La nota del gráfico pasa a "Ritmo cardíaco durante el entrenamiento". La aclaración técnica se borra o pasa al plegable.
   - Cuando todo cae debajo de la zona 1, se ve la frase "Todo el entrenamiento por debajo de la zona 1 (suave)" en lugar de una barra gris llena.
   - El párrafo de FC máxima se acorta a "FC máxima estimada por edad: 186 lpm".
3. **Hoy**
   - Los detalles usan lenguaje común:
     - estrés: "de 0 a 100 · 29 mediciones";
     - FC: "medida 17 de 17 horas";
     - sueño: "puntaje 82 de 100".
   - El gráfico de FC suma marcas de hora en el eje (0, 6, 12, 18).
4. **Historial**
   - Suma un gráfico de horas de sueño por día, con el mismo componente que el de pasos.
5. **Todos los gráficos**
   - Cada gráfico tiene una descripción para TalkBack que resume los datos, por ejemplo "Pasos por día, máximo 5.120 el viernes".

## Fuera de alcance

- La web (`apps/web`): va en `web-ui-redesign`.
- Cambiar los cálculos: solo cambia cómo se muestran.
- Lo que la pulsera no informa sigue ausente ("—"), nunca 0.

## Impact

- `apps/mobile/Workouts.tsx`, `DayScreen.tsx`, `History.tsx` y, si hace falta un eje compartido, `ui.tsx`.
- Specs: `workouts-screen` (o el que cubra Ejercicio), `today-screen` y `history-screen`.
