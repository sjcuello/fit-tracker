## Why

Hoy muestra todo con el mismo peso y en una sola columna:

- Antes del primer dato hay fecha, dos píldoras de estado (envío y batería) y dos botones grandes ("Actualizar" y "Enviar (8)"): casi la mitad de la pantalla. Con la conexión permanente, actualizar casi no hace falta, y además ya se puede deslizar hacia abajo.
- Seis tarjetas con un número enorme cada una (pasos, calorías, estrés, SpO2, FC, sueño). Para ver cómo fue el día hay que recorrer tres pantallas de scroll.
- La tabla "Por hora" ocupa una pantalla entera de 24 filas, siempre abierta, y mezcla pasos con FC.
- Al pie aparece un texto técnico ("Guardado en el teléfono: 4852 minutos").
- Los ejercicios del día no aparecen en Hoy: solo en la pestaña Ejercicio.

## What Changes

```
Hoy                         ● Conectada  ⟳
‹     martes, 29 de diciembre      ›
Leída 15:22 · 8 sin enviar · Enviar
┌──────────┬──────────┬──────────┐
│ 302      │ 7 h 03   │ 45–94    │
│ pasos    │ sueño 84 │ FC lpm   │
├──────────┼──────────┼──────────┤
│ 26 kcal  │ 15–65    │ 97 %     │
│          │ estrés   │ SpO2     │
└──────────┴──────────┴──────────┘
ACTIVIDAD
  Pasos: gráfico por hora (el de hoy)
  Ejercicios: Otro · 8 min · 22 kcal   ›   (abre Ejercicio)
SUEÑO · anoche
  01:14 a 08:17 · barra de etapas · FC, HRV, SpO2, respiración
CORAZÓN Y ESTRÉS
  FC: rango y cobertura · Estrés · SpO2
Por hora ▸                (plegado)
```

1. **Encabezado compacto**:
   - el estado de la pulsera (conectada o no) y "⟳ Actualizar" chico junto al título; deslizar hacia abajo sigue actualizando;
   - una sola línea de estado con la última lectura, los datos sin enviar y un enlace "Enviar";
   - la batería ya está en Ajustes y sale de acá, salvo cuando está baja: ese aviso queda.
2. **Resumen arriba**: una grilla de 6 casillas con el número del día y su unidad. Tocar una casilla baja a su detalle. Lo ausente dice "—" o "Sin datos", nunca 0.
3. **Detalle agrupado** en Actividad (pasos, calorías, ejercicios del día), Sueño y Corazón y estrés. Cada grupo con encabezado, y números de tamaño normal: el número grande ya está en el resumen.
4. **Ejercicios del día** en Actividad, leídos de la base local, con un enlace a la pestaña Ejercicio.
5. **Por hora plegado**: se abre a pedido, y el texto técnico del pie pasa adentro.

**Fuera de alcance**:
- los cálculos (qué se suma y cómo) no cambian;
- los días anteriores que se abren desde Historial usan la misma pantalla, así que también cambian;
- Datos simulados usa la misma pantalla y hereda el diseño.

## Capabilities

### New Capabilities
- `today-screen`: orden de Hoy, con encabezado compacto, resumen, detalle por grupos y la tabla por hora plegada.

### Modified Capabilities
- `band-battery`: la batería se ve en Ajustes; en Hoy solo cuando está baja.
- `batched-upload`: lo pendiente se ve en la línea de estado de Hoy, con el enlace "Enviar".

## Impact

- **Código**: `apps/mobile/DayScreen.tsx`, el más grande (unas 720 líneas). Además, una lectura de los ejercicios del día desde `@fit-tracker/storage`, que ya existe para Ejercicio.
- **Sin cambios**: no hay dependencias, código nativo, API ni migraciones nuevas, y no cambia nada de la pulsera.
- **Prueba**: en el moto g84, con el día de hoy, un día de Historial y Datos simulados.
