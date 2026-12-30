## Why

Santiago (30/12): las seis casillas de arriba de Hoy (pasos, sueño, FC, kcal, estrés, SpO2) "quedan redundantes" con el resto de la pantalla. Cada valor ya está, más grande y con su contexto, en su grupo de abajo: pasos y calorías en Actividad (y en las donas, en el día de hoy), el sueño con su puntaje en Sueño, la FC, el estrés y la SpO2 en Corazón y estrés. Las casillas ocupan unos 400 px antes del primer gráfico. Fase 4 (UX diaria, maestro §11).

## What Changes

- Hoy deja de mostrar las casillas. Debajo del encabezado van las donas de objetivos (solo hoy) y después los grupos.
- En un día pasado, sin donas, Actividad queda directo debajo del encabezado.
- Se pierde el salto al grupo que hacía tocar una casilla. Con los grupos a un scroll de distancia no hace falta.
- `Tiles` sigue en `ui.tsx`, porque la usan los promedios de Historial.

```
Hoy                         ● Conectada  ⟳
Miércoles 30 de diciembre ▾
L  M  [M]  J  V  S  D
Último dato 10:32 · 92 sin enviar   Enviar
┌ (15) de 321 kcal   (253) de 5.000 pasos ┐   solo hoy
ACTIVIDAD
┌ Pasos 253 … gráfico ┐
…
```

## También

- **Lectura automática y reconexión**: el 30/12 Hoy mostró en rojo "Lectura automática: La conexión permanente está reconectando", que la spec ("Encabezado compacto") no permite. Fue una carrera: la conexión se cortó entre la revisión y la lectura. Si al fallar la conexión está reconectando, la lectura automática ahora solo lo anota en el registro.

## Impact

- `apps/mobile/DayScreen.tsx`: se sacan las casillas y el `jump` que solo usaban ellas, si nada más lo usa.
- Spec `today-screen`: se elimina "Resumen del día" y "Objetivos de hoy" pasa a ir debajo del encabezado. Después de archivar, actualizar el Purpose de `today-screen`, que menciona "seis casillas".
- Sin datos, API ni dependencias nuevas.
