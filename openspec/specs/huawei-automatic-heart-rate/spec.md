# huawei-automatic-heart-rate Specification

## Purpose
Activar la medición automática de FC, que completa la FC de los registros por minuto.

## Requirements

### Requirement: Activación confirmada

La app SHALL enviar la activación solo tras la confirmación del usuario y si la pulsera declara `0x07/0x17`.

#### Scenario: Comando no declarado
- **WHEN** la pulsera no declara `0x07/0x17`
- **THEN** no se escribe nada y se informa

### Requirement: Rechazo visible

El sistema MUST fallar con `COMMAND_REJECTED` si la pulsera responde un estado `0x7F` distinto de 100000.

#### Scenario: Pulsera rechaza
- **WHEN** la pulsera responde un estado de error
- **THEN** la activación falla y no se informa como hecha

### Requirement: Signos vitales no medidos

El parser de minutos SHALL dejar ausentes la FC, la FC en reposo y la SpO2 que lleguen en `0` o fuera de rango, sin descartar el resto del minuto.

#### Scenario: FC sin FC en reposo
- **WHEN** un minuto trae FC 64 y FC en reposo 0
- **THEN** la muestra tiene FC 64 y no tiene FC en reposo
