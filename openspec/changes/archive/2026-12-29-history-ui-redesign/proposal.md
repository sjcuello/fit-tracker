## Why

Historial se entiende solo leyendo la leyenda del pie:

- Cada día es una fila con cinco números sin unidad: pasos, kcal, FC, sueño y una barra. Qué es cada columna lo dice un párrafo abajo de todo, y el "!" de día incompleto queda pegado al número ("!53–92").
- El resumen usa otro diseño que Hoy: dos tarjetas a media pantalla y una tercera sola a lo ancho.
- En Mes, los días antes de tener la pulsera son filas enteras de "—"; hoy hay 16 seguidas.
- El promedio cuenta el día de hoy, que todavía no terminó: 302 pasos a las 15:48 bajan el promedio de pasos por día. Pasa lo mismo con las calorías.

## What Changes

```
Historial
[ Semana | Mes ]
PROMEDIO POR DÍA · 6 días completos
┌──────────┬──────────┬──────────┐
│ 4.089    │ 225 kcal │ 6 h 22   │
│ pasos    │ calorías │ sueño    │
│ 6 de 6   │ 6 de 6   │ 5 de 7   │
└──────────┴──────────┴──────────┘
PASOS POR DÍA
  ▂ ▅ ▆ ▇ ▃ ▃ ▆      gráfico de columnas, gris = sin datos
  23 24 25 26 27 28 29
DÍAS
  Hoy, en curso                                ›
  302 pasos · 26 kcal · FC 45–94 · sueño 7 h 03
  Lunes 28                                     ›
  3.224 pasos · 249 kcal · FC 45–104 · sueño 8 h 13
  Jueves 24 · FC incompleta                    ›
  3.278 pasos · 140 kcal · FC 53–92 · sin sueño
  ···
  1 a 18 de diciembre: sin datos      (Mes: una sola línea)
ENTRENAMIENTOS
  3 entrenamientos · 20 min                    ›
```

1. **Resumen con las casillas de Hoy**: pasos, calorías y sueño. Cada casilla dice cuántos días entraron. El componente pasa a `ui.tsx` para que lo usen las dos pantallas.
2. **El día en curso no entra en los promedios**: aparece como "Hoy, en curso" en la lista, pero los promedios usan solo días terminados. El sueño sí cuenta la noche de hoy, porque ya terminó.
3. **Gráfico de pasos por día**:
   - una columna por día, con el día abajo;
   - un día sin datos se ve gris, nunca como 0;
   - en Mes las columnas son finas, sin etiqueta en cada una.
4. **Días en dos líneas con unidades**:
   - arriba el día y, si corresponde, "FC incompleta";
   - abajo los valores con su nombre ("302 pasos · 26 kcal · FC 45–94 · sueño 7 h 03");
   - se van la leyenda del pie y el "!".
5. **Días sin datos al principio del período juntos en una línea** ("1 a 18 de diciembre: sin datos"). Un día sin datos en el medio sigue con su fila y "sin datos": no se esconde.
6. **Entrenamientos como fila** con "›", igual que en Ajustes.

**Fuera de alcance**:
- moverse a semanas o meses anteriores (hoy solo están la última semana y los últimos 30 días);
- las descripciones y los gráficos de todas las pantallas: van en un change aparte, después de este.

## Capabilities

### New Capabilities
- `history-screen`: orden de Historial, con resumen, gráfico, lista de días legible y promedios solo con días terminados.

### Modified Capabilities
- `history-calories`: el promedio usa solo días terminados; un día sin calorías dice "kcal sin datos".
- `app-sleep-details`: la FC de cada día va con su nombre ("FC 52–131" o "FC sin datos").
- `app-coverage`: el día incompleto se marca con "FC incompleta" junto al nombre del día, no con "!".

## Impact

- **Código**: `apps/mobile/History.tsx`, más las casillas que se mueven de `DayScreen.tsx` a `ui.tsx`.
- **Sin cambios**: dependencias, código nativo, API y pulsera.
- **Prueba**: en el moto g84, Semana y Mes.
