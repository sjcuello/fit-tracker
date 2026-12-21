## Contexto

`App.tsx` (unas 410 líneas) mezcla la lógica de la pulsera con la pantalla. Usa `Button` de React Native y estilos propios. `log.ts` guarda líneas de texto con hora (máximo 500) y es global: también escriben el segundo plano y "Actualizar".

## Boceto

```
┌──────────────────────────────────┐
│ ← Diagnóstico                    │
├──────────────────────────────────┤
│ PULSERA                          │
│ ┌──────────────────────────────┐ │
│ │ HUAWEI Band 10 ·· D9:E3      │ │
│ │ -54 dBm · batería 61 %       │ │
│ │ [Escanear]   ☐ mostrar todos │ │
│ └──────────────────────────────┘ │
│ LEER (no cambia nada)            │
│ ┌──────────────────────────────┐ │
│ │ [Reconectar y leer]          │ │
│ │ [LinkParams] [Autoprueba]    │ │
│ └──────────────────────────────┘ │
│ CAMBIAR LA PULSERA  ⚠ escribe    │
│ ┌──────────────────────────────┐ │
│ │ FC automática           [›]  │ │
│ │ SpO2 automático         [›]  │ │
│ │ Calibrar estrés         [›]  │ │
│ │ Desactivar estrés       [›]  │ │
│ │ Configuración inicial   [›]  │ │
│ │ Vincular (recién reseteada)  │ │
│ └──────────────────────────────┘ │
│ ● Calibrando estrés… 42 s        │
│ REGISTRO              [Limpiar]  │
│ ┌──────────────────────────────┐ │
│ │ ▾ 00:51 Calibrar estrés      │ │
│ │   configuración: ok ×8       │ │
│ │   58 RR · puntaje 25 nivel 1 │ │
│ │ ▸ 00:33 Reconectar (26 caps) │ │
│ │ ✕ 23:04 Entrenamientos: …    │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```

## Decisiones

- **Registro con estructura mínima:** `log(line, { level?: 'error' })` y `logGroup(title)`, que abre una operación. Las líneas siguientes quedan en ese grupo. Las llamadas de hoy siguen funcionando: una línea sin grupo va a "General".
  - En memoria, como hoy.
  - Las reglas de privacidad del encabezado de `log.ts` no cambian.
- **Capacidades en una línea plegada:** "26 servicios, 102 comandos". Al tocarla se ven las 26 líneas, que sirven para `DEVICE_CAPABILITIES.md`.
- **Lista de equipos:** filtrada por nombre (`HUAWEI`). Con "mostrar todos" se ven todos.
- **Lectura y escritura separadas visualmente:** el bloque de escritura tiene un título con aviso. Cada acción conserva su `Alert` de confirmación.
- **Sin archivo nuevo:** `App.tsx` ya contiene solo la pantalla de Diagnóstico, y renombrarlo no aporta lo suficiente.
- **Acciones secundarias como filas compactas:** con botones de ancho completo, el registro quedaba muy abajo (primera prueba en el teléfono).
- **Pulsera elegida sola** si hay una sola pulsera Huawei cerca.
- **Hora por línea solo en "General":** dentro de una operación, el título del grupo ya la tiene.
- **"Desconectado" solo si fue un error:** una desconexión normal (status 0) cierra cada operación y no suma.
- **Fuera de alcance:** copiar o exportar el registro (pediría una dependencia de portapapeles).

## Riesgos

- Es un cambio visual sobre una pantalla de pruebas físicas: no tiene que cambiar ningún comando. Se verifica corriendo Reconectar y comparando el registro con uno de antes.
