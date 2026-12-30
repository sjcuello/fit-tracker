## Por qué

El estrés y la SpO2 se guardan en el teléfono y se ven hora por hora en Hoy, pero Historial no los muestra: no hay forma de ver cómo vienen en la semana o en el mes.

## Qué cambia

- Historial suma, debajo del sueño, dos gráficos con el mismo formato que los de pasos y sueño:
  - **Estrés por día**: el promedio de las mediciones de cada día. En Mes, el promedio de las mediciones de cada semana.
  - **SpO2 por día**: la mínima y la máxima de cada día, como una barra de rango. En Mes, de cada semana.
- El título de cada uno dice el promedio del período, ponderado por medición.
- `readHours` (`packages/storage`) devuelve además la suma de estrés y de SpO2 de cada hora, para promediar sin hacer media de medias.

## Fuera de alcance

- La web.
- Las filas de Días y Semanas: siguen igual; el detalle de un día está en Hoy.
- Líneas base personales o alertas.

## Capacidades

### Modificadas
- `history-screen`: gráficos de estrés y SpO2.

## Impacto

- `packages/storage/src/repositories.ts` (`HourSummary`, `readHours`) y su test.
- `apps/mobile/History.tsx`.
