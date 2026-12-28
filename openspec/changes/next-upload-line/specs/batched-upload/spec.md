## MODIFIED Requirements

### Requirement: Lo diferido se ve

Mientras lo leído espera la próxima subida, la píldora de Hoy MUST seguir mostrando "N datos sin enviar", y Ajustes → Segundo plano MUST decir cada cuánto sube y, si hay uno esperando, la hora del próximo envío en la misma línea ("· próximo envío HH:MM").

#### Scenario: Datos esperando la subida
- **WHEN** una corrida automática leyó y agrupó el envío
- **THEN** Hoy muestra "N datos sin enviar" con el botón "Enviar (N)", y Ajustes dice "próximo envío HH:MM"
