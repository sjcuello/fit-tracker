## MODIFIED Requirements

### Requirement: Lo diferido se ve

Mientras lo leído espera la próxima subida, la línea de estado de Hoy MUST seguir mostrando "N datos sin enviar". Ajustes → Conexión y lectura MUST decir cada cuánto sube y, si hay un envío esperando, la hora del próximo envío en la misma línea ("· próximo envío HH:MM").

#### Scenario: Datos esperando la subida
- **WHEN** una corrida automática leyó y agrupó el envío
- **THEN** Hoy muestra "N datos sin enviar" con el enlace "Enviar", y Ajustes dice "próximo envío HH:MM"
