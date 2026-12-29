# settings-navigation Specification

## Purpose
Cómo se recorre Ajustes en la app: un índice con el estado de cada grupo en una línea, y subpantallas que vuelven a Ajustes de la misma forma.

## Requirements

### Requirement: Ajustes como índice con subpantallas

Cada grupo de Ajustes MUST mostrar filas de una línea con su estado actual (por ejemplo "Permanente · lee cada 15 min"). Tocar una fila MUST abrir su subpantalla. Cada subpantalla MUST tener arriba "‹ Ajustes", que el lector de pantalla anuncia como "Volver a Ajustes", y el botón atrás de Android MUST volver a Ajustes. Conexión y lectura, Clima en la pulsera, Detalles y desvincular y Datos simulados MUST mantener visibles las pestañas, con Ajustes marcada.

#### Scenario: Abrir y volver
- **WHEN** Santiago toca "Conexión y lectura" y después "‹ Ajustes" o el botón atrás
- **THEN** ve los dos interruptores en su subpantalla y vuelve a Ajustes con los resúmenes al día

#### Scenario: Alerta oficial vigente
- **WHEN** hay una alerta oficial vigente para la ubicación del clima
- **THEN** la fila "Clima en la pulsera" la menciona sin abrir la subpantalla
