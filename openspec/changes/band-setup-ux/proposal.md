## Why

El 21/12 se restableció la pulsera y se volvió a vincular y configurar desde Diagnóstico. Funcionó, pero solo con ayuda: Santiago escaneó, tocó el resultado y "no hacía nada". Diagnóstico es una pantalla de pruebas, no un flujo para una persona.

Lo que se vio:

- Tocar el resultado del escaneo solo lo selecciona; "Vincular (solo recién reseteada)" está más abajo, en otra sección.
- El registro pone lo más nuevo arriba, pero la pantalla no se mueve: una operación que terminó bien parece colgada en "Conectando…".
- Después de vincular hay que tocar, uno por uno y con su diálogo, "Configuración inicial", "FC automática", "SpO2 automático" y "Calibrar estrés". Nada dice qué falta ni qué quedó activo.
- Recién reseteada, la pulsera no tiene archivos de sueño ni de estrés y la descarga se rechaza con 144001: se muestra en rojo como error técnico ("File download refused with status 144001"), aunque es lo esperable.
- Mientras corre una operación, los botones quedan en gris sin explicar por qué.

## What Changes

- Un flujo "Vincular la pulsera" en Ajustes, paso a paso: escanear → elegir → aceptar en la pulsera → configurar (hora y acuerdos, FC, SpO2, estrés con su minuto quieto) → primera lectura. Cada paso dice qué hace, qué escribe en la pulsera y cuándo terminó.
- Ajustes muestra qué mediciones automáticas quedaron activas, con la fecha en que se activaron.
- Los mensajes de la pulsera pasan a lenguaje de persona ("todavía no hay sueño registrado desde el reset") y el detalle técnico queda plegado.
- Diagnóstico queda como herramienta de pruebas: el registro muestra lo último y queda a la vista.

## Capabilities

### New Capabilities
- `band-setup-ux`: vincular y configurar la pulsera sin conocer Diagnóstico.

### Modified Capabilities
- Ninguna.

## Impact

`apps/mobile` (Ajustes, `BandCard.tsx`, Diagnóstico en `App.tsx`, `band.ts`). Las escrituras en la pulsera siguen siendo las mismas y cada una con confirmación.
