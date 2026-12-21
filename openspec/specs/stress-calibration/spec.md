# stress-calibration Specification

## Purpose
TBD - created by archiving change stress-calibration. Update Purpose after archive.

## Requirements

### Requirement: Calibración con medición real

La app MUST calcular la calibración solo con intervalos RR medidos por la pulsera en esa sesión, descartando los de calidad 0, y MUST NOT activar nada si el cálculo falla o no hay RR suficientes.

#### Scenario: Sin RR válidos
- **WHEN** la medición de 60 s termina sin RR con calidad distinta de 0
- **THEN** la app informa el error y no escribe en la pulsera

### Requirement: Escritura con confirmación

Activar o desactivar el estrés automático MUST pedir confirmación antes de escribir en la pulsera, y MUST quedar en el registro en vivo con lo que respondió la pulsera.

#### Scenario: Activar
- **WHEN** la calibración terminó y la persona confirma
- **THEN** la app manda el interruptor emotion y la calibración, y muestra puntaje, nivel y respuesta

#### Scenario: Desactivar
- **WHEN** la persona confirma desactivar
- **THEN** la app manda el estado apagado y no manda calibración
