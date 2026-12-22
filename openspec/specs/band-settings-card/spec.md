# band-settings-card Specification

## Purpose
TBD - created by archiving change band-settings-card. Update Purpose after archive.

## Requirements

### Requirement: Estado de la pulsera

Ajustes SHALL mostrar, para la pulsera vinculada, una línea de resumen con la batería y hace cuánto se leyó, y un botón "Leer ahora" que informa el resultado (aviso breve si sale bien, error en la sección si falla). En un desplegable "Detalles" SHALL mostrar el firmware, las mediciones automáticas activadas desde esta app y "Desvincular la pulsera". La cantidad de servicios y comandos SHALL verse en Diagnóstico, no en Ajustes. Lo que no se conoce MUST decir "sin dato", nunca un valor inventado.

#### Scenario: Pulsera leída
- **WHEN** la pulsera se leyó con esta versión de la app
- **THEN** el resumen muestra batería y última lectura, y el desplegable muestra firmware y mediciones automáticas

#### Scenario: Lectura sin firmware
- **WHEN** una lectura no pudo pedir el firmware
- **THEN** el desplegable sigue mostrando el último firmware conocido

#### Scenario: Leer ahora falla
- **WHEN** "Leer ahora" no puede conectar con la pulsera
- **THEN** la sección Pulsera muestra la causa legible con "Reintentar" y el resumen conserva la última lectura buena
