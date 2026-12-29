## Why

Santiago revisó la parte de arriba de Hoy (29/12) y encontró cinco problemas:

- Hay demasiado espacio entre los componentes.
- No se puede elegir el mes.
- Los objetivos deberían ser donas.
- Hay mucho texto. Después de cada lectura quedaba un párrafo ("Lectura: 0 minutos nuevos o corregidos desde el…", "Envío: 1 lote confirmado").
- No le convencen los botones ‹ y › para pasar de día.

Eligió la tira de la semana con calendario del mes, y dos donas lado a lado.

## What Changes

1. **Selector de día:**
   - Arriba, la fecha elegida ("Martes 29 de diciembre ▾"). Al tocarla se abre el calendario del mes, con ‹ y › para cambiar de mes.
   - Debajo, la tira de la semana (L a D), con el día elegido en un círculo de color y hoy resaltado.
   - La tira se desliza para ir a semanas anteriores.
   - No se pueden elegir días antes del primer dato guardado ni después de hoy.
   - Desaparecen los botones ‹ y › a los lados de la fecha.
2. **Objetivos en donas:**
   - Una dona para calorías y otra para pasos, con lo hecho en el centro y "de 321 kcal" debajo.
   - Sin datos, la dona queda gris con "—".
   - Ejercicio y de pie no aparecen en Hoy: sin su avance, solo el objetivo no suma (Santiago). Siguen en Objetivos.
   - Sale el título "Objetivos de hoy".
3. **Menos texto:**
   - El resultado de "Actualizar" pasa a un aviso breve ("Pulsera leída: N minutos nuevos" y el estado del envío). El detalle sigue en el registro.
   - La lectura automática no muestra aviso.
4. **Menos espacio:**
   - El botón ⟳ pierde el círculo blanco y queda solo el ícono, con 48 dp para tocar.
   - La línea de estado es más baja.

## Fuera de alcance

- Las casillas y el detalle por grupos de Hoy.
- El título "Hoy" cuando se ve un día pasado.

## Impact

- `apps/mobile/DayPicker.tsx` (nuevo), `DayScreen.tsx` y `Goals.tsx`
- Spec: `today-screen`
