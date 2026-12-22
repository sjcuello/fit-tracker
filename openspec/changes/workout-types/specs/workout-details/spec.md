## MODIFIED Requirements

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
