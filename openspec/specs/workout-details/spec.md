# workout-details Specification

## Purpose
TBD - created by archiving change workout-details. Update Purpose after archive.

## Requirements

### Requirement: Calorías del entrenamiento

La app y la web MUST mostrar las calorías de un entrenamiento en kcal tal como las manda la pulsera, y "Sin datos" cuando faltan.

#### Scenario: Pesas del 22/12
- **WHEN** el entrenamiento tiene `caloriesRaw` 50
- **THEN** la app y la web dicen "50 kcal"

### Requirement: Tipo confirmado

La app y la web MUST nombrar el tipo de entrenamiento con la tabla de códigos de Huawei que lista Gadgetbridge, con nombres en español propios, MUST decir "Tipo desconocido (código N)" para un código fuera de la tabla y "Tipo sin dato" cuando falta el código.

#### Scenario: Código confirmado
- **WHEN** el código es 140
- **THEN** dice "Levantamiento de pesas"

#### Scenario: Código de la tabla
- **WHEN** el código es 2
- **THEN** dice "Caminata al aire libre"

#### Scenario: Código sin confirmar
- **WHEN** el código es 144
- **THEN** dice "Tipo desconocido (código 144)"

### Requirement: Duración como en la pulsera

La app y la web MUST mostrar la duración con segundos.

#### Scenario: 1113 segundos
- **WHEN** la duración es 1113 s
- **THEN** dice "18 min 33 s"

### Requirement: Distancia como en la pulsera

La app y la web MUST mostrar la distancia de un entrenamiento en km con dos decimales, a partir de los metros que manda la pulsera, y "Sin datos" cuando falta.

#### Scenario: Caminata del 22/12
- **WHEN** el entrenamiento tiene `distanceRaw` 110
- **THEN** la app y la web dicen "0,11 km", como la pantalla de la pulsera
