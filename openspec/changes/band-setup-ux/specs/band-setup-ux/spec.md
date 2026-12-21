## ADDED Requirements

### Requirement: Vincular paso a paso
La app SHALL ofrecer en Ajustes un flujo para vincular y configurar la pulsera recién reseteada, que indique en cada paso qué hace, si escribe en la pulsera y cuándo terminó, sin pasar por Diagnóstico.

#### Scenario: Pulsera recién reseteada
- **WHEN** la persona elige su pulsera del escaneo
- **THEN** la app le pide aceptar en la pulsera, la configura con su confirmación y termina con una lectura, mostrando el avance de cada paso

### Requirement: Mensajes comprensibles
Un rechazo esperable de la pulsera (por ejemplo, un archivo que todavía no existe después del reset) MUST mostrarse en lenguaje de persona y no como error, con el detalle técnico disponible pero plegado.

#### Scenario: Sin sueño desde el reset
- **WHEN** la descarga del sueño se rechaza con 144001 en una pulsera recién reseteada
- **THEN** la app dice que todavía no hay sueño registrado, sin texto en rojo
