# settings-navigation Specification

## Purpose
Cómo se recorre Ajustes en la app: un índice con el estado de cada grupo en una línea, y subpantallas que vuelven a Ajustes de la misma forma.

## Requirements

### Requirement: Ajustes como índice con subpantallas

Lo que era Ajustes MUST estar en dos pestañas:

- **Pulsera:** la tarjeta de la pulsera; las filas Conexión y lectura, Clima en la pulsera, Mediciones automáticas y Detalles y desvincular; y Diagnóstico y registro.
- **Yo:** la cuenta y el perfil, Objetivos, el tema, exportar, Datos simulados y cerrar sesión.

Cada fila MUST ser de una línea y mostrar su estado actual (por ejemplo "Permanente · lee cada 15 min"). Tocar una fila MUST abrir su subpantalla.

Cada subpantalla:

- MUST tener arriba "‹ Pulsera" o "‹ Yo", según su pestaña, y el lector de pantalla MUST anunciarlo como "Volver a …";
- con el botón atrás de Android MUST volver a su pestaña.

Conexión y lectura, Clima en la pulsera, Detalles y desvincular, Objetivos y Datos simulados MUST mantener visibles las pestañas, con la suya marcada.

#### Scenario: Abrir y volver
- **WHEN** Santiago toca "Conexión y lectura" en Pulsera y después "‹ Pulsera" o el botón atrás
- **THEN** ve los dos interruptores en su subpantalla y vuelve a Pulsera con los resúmenes al día

#### Scenario: Alerta oficial vigente
- **WHEN** hay una alerta oficial vigente para la ubicación del clima
- **THEN** la fila "Clima en la pulsera" la menciona sin abrir la subpantalla
