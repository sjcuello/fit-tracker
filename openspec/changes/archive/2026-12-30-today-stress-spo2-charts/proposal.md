## Why

En Hoy, las tarjetas de Estrés y SpO2 dicen solo el mínimo y el máximo del día ("15–46 · 20 mediciones", "94–99 % · 51 mediciones"). No se ve cuándo subió el estrés ni cuándo bajó la SpO2, que es lo que importa: una SpO2 de 94 de noche no es lo mismo que de día. La FC sí tiene gráfico. Surgió en la revisión del 30/12, cuando Santiago preguntó qué más se podía mejorar. Fase 4 (UX diaria, maestro §11).

## What Changes

- Estrés y SpO2 muestran, debajo de su número, un gráfico por hora como el de FC: una barra de la mínima a la máxima de cada hora con mediciones, gris si no hay, y la escala con la mínima y la máxima del día.
- Se usan las horas que ya guarda el teléfono (`stressMin/Max`, `spo2Min/Max`). No se agrega lectura nueva.
- El texto de abajo queda igual ("nivel según la pulsera, mínimo y máximo · N mediciones").

## Decisión (Santiago, 30/12)

Escala de la mínima a la máxima del día, como la FC.

## Impact

- `apps/mobile/DayScreen.tsx`: `HeartChart` pasó a `RangeChart`, que usan FC (cada 15 min), estrés y SpO2 (por hora).
- Spec `app-heart-chart`: requisito nuevo.
- Sin API, datos ni migraciones.
