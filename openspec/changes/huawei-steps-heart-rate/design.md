## Context

Port de `FitnessData.MessageCount/MessageData.StepResponse/FitnessTotals`, `GetStepDataCountRequest` y `GetStepDataRequest` de Gadgetbridge (`b7bbf2c3b`). Corre después de `huawei-auth` y conviene gatearlo con `huawei-capabilities` (`supportsCommand(0x07, 0x0a)` / `0x0b`; la Band 10 los declara).

## Goals / Non-Goals

**Goals:** mismos bytes y mismos minutos que GB en sus vectores; ningún valor inventado; nada de escrituras.

**Non-Goals:** persistencia, unidades (calorías y distancia se devuelven crudas; GB tampoco las convierte), sueño, FC en vivo.

## Decisions

- **Campos ausentes = `undefined`**, no `-1` como GB: ausente nunca se confunde con un valor.
- **Valores sin signo.** GB lee FC, SpO2 y offsets como `byte` con signo (FC > 127 queda negativa) y los de 2 bytes como `short` con signo. Divergencia deliberada.
- **Tags enteros de 1 a 4 bytes** (`getUint`): los vectores de GB codifican el offset `0x05` como `int` de 4 bytes y el firmware lo manda en 1.
- **Bucle de registros que nunca retrocede.** GB adopta el número devuelto; acá se toma el máximo entre el índice pedido y el devuelto.
- **Minuto malformado** → `error` y sin valores, con los mismos textos que GB.

## Risks / Trade-offs

- [Sin muestras propias] → la primera sincronización con BHS no trajo datos (banda recién reseteada). Repetir el paso 8 tras 15–30 min de uso y comparar con la pantalla de la pulsera.
- [Unidades de calorías/distancia sin verificar] → se devuelven crudas; se fijan contra la pantalla de la pulsera en el paso 8.
