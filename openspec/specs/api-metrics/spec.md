# api-metrics Specification

## Purpose
Leer lo medido sin inventar lo que falta.

## Requirements

### Requirement: Serie por minuto

El sistema SHALL devolver un punto por minuto medido, con su unidad, y MUST omitir los minutos sin medición.

#### Scenario: Cero y ausente
- **WHEN** un minuto tiene 0 pasos y el siguiente no tiene pasos medidos
- **THEN** el primero aparece con 0 y el segundo no aparece

#### Scenario: Dos fuentes
- **WHEN** hay datos simulados y medidos del mismo minuto
- **THEN** la serie trae solo los de la fuente pedida

### Requirement: Paginado

El sistema SHALL limitar la respuesta a 1440 puntos y un rango de 31 días, e indicar dónde sigue.

#### Scenario: Hay más puntos
- **WHEN** quedan puntos después del límite
- **THEN** la respuesta trae `nextFrom`, y pedir desde ahí no repite ni saltea puntos

### Requirement: Solo datos propios

El sistema MUST responder 404 por una pulsera ajena o inexistente.

#### Scenario: Acceso cruzado
- **WHEN** un usuario pide la serie de la pulsera de otro
- **THEN** responde 404 sin datos
