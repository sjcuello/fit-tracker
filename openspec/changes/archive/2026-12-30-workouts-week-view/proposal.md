## Why

Revisión de Ejercicio en el teléfono (30/12), aprobada por Santiago ("dale con todo lo de Ejercicio"):

1. El gráfico de 12 semanas arrancaba el 12/10: 10 de las 12 barras estaban vacías.
2. Usaba otro lenguaje que Historial: barras grises con la elegida en azul, círculos por día de tamaño variable y una leyenda de dos líneas.
3. Abajo mostraba un solo día, hoy, con "No hay entrenamientos este día" aunque la semana tenía 3.
4. "Minutos de intensidad: 0" con 20 min entrenados no decía por qué.

Fase 4 (UX diaria, maestro §11).

## What Changes

```
Ejercicio
┌ Minutos por semana              máx. 88 min ┐   desde la primera semana con entrenamientos
│ ████████████   ▃▃▃▃▃▃▃▃▃▃▃                  │   azul, la elegida subrayada
│ 21/12                         esta semana   │
└─────────────────────────────────────────────┘
‹            Esta semana            ›
┌ 20 min, 3 entrenamientos · 55 kcal ─────────┐
│     █                                       │   una barra por día, sin leyenda
│ lun 28 mar 29 mié 30 jue 31 vie 1 sáb 2 dom 3│
│ Minutos de intensidad: 0                    │
│ Ningún minuto llegó a 120 lpm, donde empieza│
│ la intensidad moderada. La OMS sugiere 150… │
│ Carga de la semana: 0 …                     │
└─────────────────────────────────────────────┘
Entrenamientos                                    "Martes 29" + "Toda la semana" si hay un día elegido
3 × Otro
┌ Otro  mar 29 · 12:05 · 10 min · 29 kcal   ▼ ┐
```

- **Semanas:** el gráfico empieza en la primera semana con entrenamientos, dentro de las 12 que se leen. Con una sola semana no se muestra, porque la tira de abajo ya la cubre. Las barras son azules, como en Historial, y la semana elegida queda subrayada.
- **La semana:** se elige con ‹ › o tocando su barra. Muestra el resumen y una barra por día. Un día sin entrenamientos queda sin barra y sin gris, porque no es un dato faltante. Los días que todavía no pasaron no se pueden tocar.
- **La lista:** son los entrenamientos de la semana, con el día en cada fila. Tocar un día filtra la lista y el título pasa a ser el día, con "Toda la semana" para volver. Tocar el mismo día otra vez también vuelve.
- **Ceros explicados:**
  - Intensidad 0 con minutos con FC: "Ningún minuto llegó a N lpm, donde empieza la intensidad moderada".
  - Intensidad 0 sin FC: "Los entrenamientos no tienen FC".
  - Carga 0 sin minutos faltantes: "Ningún minuto llegó a la zona 1 (N lpm)". Si faltan minutos, se sigue diciendo "Incompleta".

## Fuera de alcance

- Ir más atrás de 12 semanas: `ponytail`, se agrega cuando haya más historia.
- El detalle de cada entrenamiento (FC, zonas, comparación) no cambia.

## Impact

- `apps/mobile/Workouts.tsx` (pantalla principal, fila, intensidad y carga); `apps/mobile/DayPicker.tsx` exporta `Arrow`.
- Spec `app-workouts-tab`: pestaña, gráfico, elegir semana y día, intensidad y carga.
- Sin API, datos ni migraciones.
