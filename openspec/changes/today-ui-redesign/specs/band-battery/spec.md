## MODIFIED Requirements

### Requirement: Batería a la vista

Ajustes MUST mostrar el último nivel de batería conocido y de cuándo es. Hoy MUST mostrarlo solo por debajo del 20 %, con el aviso de que conviene cargarla. Sin ningún valor guardado, ninguna pantalla MUST mostrar un porcentaje inventado.

#### Scenario: Batería normal
- **WHEN** el último valor es 68 % leído a las 15:09
- **THEN** Ajustes muestra "Batería 68 %" con la hora de la lectura, y Hoy no muestra la batería

#### Scenario: Batería baja
- **WHEN** el último valor es menor a 20 %
- **THEN** Hoy muestra el aviso como advertencia y dice que conviene cargarla

#### Scenario: Valor de otro día
- **WHEN** el último valor se leyó otro día
- **THEN** el aviso de Hoy se muestra con su fecha, no solo la hora

#### Scenario: Sin valor
- **WHEN** nunca se leyó la batería
- **THEN** no se muestra ningún porcentaje
