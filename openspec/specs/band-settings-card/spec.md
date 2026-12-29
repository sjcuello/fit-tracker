# band-settings-card Specification

## Purpose
TBD - created by archiving change band-settings-card. Update Purpose after archive.

## Requirements

### Requirement: Estado de la pulsera

Ajustes SHALL mostrar arriba, para la pulsera vinculada:
- si está conectada por la conexión permanente, conectando o si se conecta para cada lectura;
- una línea con la batería y hace cuánto se leyó;
- un botón "Leer ahora" que informa el resultado: aviso breve si sale bien, error en la tarjeta si falla.

La subpantalla "Detalles y desvincular" SHALL mostrar el firmware, las mediciones automáticas activadas desde esta app y "Desvincular la pulsera". La cantidad de servicios y comandos SHALL verse en Diagnóstico, no en Ajustes. Lo que no se conoce MUST decir "sin dato", nunca un valor inventado.

#### Scenario: Pulsera leída
- **WHEN** la pulsera se leyó con esta versión de la app
- **THEN** la tarjeta muestra batería y última lectura, y la subpantalla muestra firmware y mediciones automáticas

#### Scenario: Lectura sin firmware
- **WHEN** una lectura no pudo pedir el firmware
- **THEN** la subpantalla sigue mostrando el último firmware conocido

#### Scenario: Leer ahora falla
- **WHEN** "Leer ahora" no puede conectar con la pulsera
- **THEN** la tarjeta muestra la causa legible con "Reintentar" y conserva la última lectura buena
