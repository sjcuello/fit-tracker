## Why

Santiago (30/12): en Mes, Historial muestra información por día cuando "se debería ver info por semanas, es más correcto". Con 30 columnas el gráfico no se puede leer día por día, y la lista de Días repite en 30 filas lo que Semana ya muestra. Fase 4 (UX diaria, maestro §11).

## What Changes

En Mes, la unidad pasa a ser la semana, de lunes a domingo, como en Ejercicio y en la tira de Hoy:

```
Historial                 [ Semana | Mes ]
Rachas                    (sin cambios)
Promedio por día · 29 días terminados   (sin cambios)
Pasos por día, por semana
  ▇  ▅  ▆  ▇  ▁        promedio por día con datos de cada semana
 30/11 7/12 14/12 21/12 Esta
Sueño por noche, por semana   (promedio por noche con datos)
Semanas
  Esta semana, en curso
  3 de 3 días · 3.994 pasos/día · 225 kcal/día · sueño 7 h 10       ›
  21 a 27 de diciembre
  7 de 7 días · 4.120 pasos/día · 231 kcal/día · sueño 6 h 32       ›
  30 de noviembre a 13 de diciembre: sin datos
```

- **Período Mes**: las últimas 5 semanas de lunes a domingo, con la actual en curso. Hoy son los últimos 30 días, que cortan semanas por la mitad.
- **Gráficos**: una columna por semana con el **promedio por día con datos** (pasos) o **por noche con datos** (sueño). No es la suma: una semana con días sin pulsera se vería baja, y ausente ≠ 0. La semana en curso se ve más clara. Una semana sin datos se ve gris.
- **Lista**: "Semanas" en lugar de "Días", una fila por semana con cuántos días tienen datos y los promedios. Las semanas sin datos del principio van en una línea, como hoy los días.
- **Promedios de arriba**: se siguen calculando con los días, no como promedio de las semanas (media de medias sin ponderar es incorrecta).
- **Rachas**: sin cambios. Cuentan días desde el primer objetivo, sea cual sea el período. La tira de puntos se sacó en `history-goal-streaks` (30/12).

## Decisiones (Santiago, 30/12: A y 5 semanas)

1. **Qué hace tocar una semana.**
   - A. Abre Semana en esa semana, y Semana pasa a ser de lunes a domingo, con deslizar o ‹ › para ir a otras. Es coherente con Ejercicio y con la tira de Hoy.
   - B. Semana sigue siendo los últimos 7 días, y las filas de Mes no se tocan.

   Recomendado: **A**. Cambia Semana: hoy muestra 24 a 30, y con A mostraría 28/12 a 3/1, con los días futuros vacíos.
2. **Cuántas semanas tiene Mes.** Recomendado: 5, que son unos 30 días. La alternativa es el mes calendario, pero diciembre empieza un martes y sus semanas quedan cortadas.

## Impact

- `apps/mobile/History.tsx`: carga por semanas en Mes, `ByDay` generalizado a columnas por semana, filas de semana. Con la decisión A, Semana con semana calendario y navegación.
- Spec `history-screen`: se modifican los gráficos y la lista.
- Sin API, contratos ni migraciones. Los promedios usan `packages/algorithms` solo si aparece una regla nueva.
