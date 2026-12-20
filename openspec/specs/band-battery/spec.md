# band-battery Specification

## Purpose
TBD - created by archiving change band-battery. Update Purpose after archive.

## Requirements

### Requirement: Batería leída con cada lectura

Cada lectura de la pulsera MUST pedir también el nivel de batería, solo lectura, y guardarlo en el teléfono con la hora en que se leyó. Si ese pedido falla, la lectura de datos MUST seguir siendo válida y la batería MUST quedar con su último valor conocido.

#### Scenario: Lectura con batería
- **WHEN** "Actualizar", la lectura automática o el segundo plano leen la pulsera
- **THEN** queda guardado el porcentaje de batería y la hora

#### Scenario: Falla el pedido de batería
- **WHEN** la pulsera no contesta el pedido de batería
- **THEN** los datos leídos se guardan y envían igual, y la batería conserva el valor anterior

### Requirement: Batería a la vista

Hoy MUST mostrar el último nivel de batería conocido y de cuándo es. Por debajo del 20 % MUST avisar que conviene cargarla. Sin ningún valor guardado MUST NOT mostrar un porcentaje inventado.

#### Scenario: Batería normal
- **WHEN** el último valor es 68 % leído a las 15:09
- **THEN** Hoy muestra "Pulsera: 68 % · a las 15:09"

#### Scenario: Batería baja
- **WHEN** el último valor es menor a 20 %
- **THEN** el aviso se ve como advertencia y dice que conviene cargarla

#### Scenario: Valor de otro día
- **WHEN** el último valor se leyó otro día
- **THEN** se muestra con su fecha, no solo la hora

#### Scenario: Sin valor
- **WHEN** nunca se leyó la batería
- **THEN** no se muestra ningún porcentaje
