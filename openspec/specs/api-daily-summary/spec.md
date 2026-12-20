# api-daily-summary Specification

## Purpose
Resumir días, semanas y meses sin que lo no medido parezca un cero.

## Requirements

### Requirement: Un resumen por día local

El sistema SHALL devolver, para cada fecha local de `[from, to)` en la zona del usuario, los pasos (suma de deltas por minuto, `count`, `measured`), la FC (promedio de los minutos medidos, mínima y máxima, en lpm, `measured`) y el sueño (sesiones que terminan ese día y duración en minutos de la más larga, con su puntaje, `device_estimate`), de la fuente pedida (`huawei_history` o `simulator`), con los minutos medidos de cada métrica y, para la FC, las horas locales con al menos un minuto de FC (`hours`). Máximo 31 días.

#### Scenario: Día sin datos
- **WHEN** un día del rango no tiene minutos ni sesiones
- **THEN** aparece con su fecha y sin `steps`, `heartRate` ni `sleep`, sin 0 ni nulos

#### Scenario: Cero medido
- **WHEN** un día tiene un minuto con 0 pasos
- **THEN** `steps` está, con `total` 0 y sus minutos

#### Scenario: Medianoche local
- **WHEN** hay minutos a las 23:59 y a las 00:00 locales
- **THEN** quedan en días distintos

#### Scenario: Noche que cruza la medianoche y siesta
- **WHEN** una noche empieza un día y termina el siguiente, y ese día hay también una siesta
- **THEN** cuentan en el día en que terminan, con 2 sesiones y la duración de la noche, sin sumarse

#### Scenario: Horas con FC
- **WHEN** un día tiene 3 minutos de FC en la misma hora local
- **THEN** `heartRate.minutes` es 3 y `heartRate.hours` es 1

### Requirement: Total del rango ponderado

El sistema SHALL devolver el total del rango desde las sumas y conteos de minutos, decir en cuántos días hay datos de cada métrica y sumar las horas con FC de sus días.

#### Scenario: Días con distinta cobertura
- **WHEN** un día tiene 1 minuto a 60 lpm y otro 3 minutos a 100 lpm, cada uno en una sola hora
- **THEN** el promedio del rango es 90 lpm, no 80, y `heartRate.hours` es 2

#### Scenario: Rango sin datos
- **WHEN** no hay datos en el rango
- **THEN** el total viene vacío

### Requirement: Solo datos propios

El sistema MUST responder 404 por una pulsera ajena o inexistente y tomar la zona y el usuario del token.

#### Scenario: Acceso cruzado
- **WHEN** Bob pide el resumen de la pulsera de Alice
- **THEN** responde 404 sin datos
