# api-sleep Specification

## Purpose
Leer las noches guardadas sin inventar lo que falta.

## Requirements

### Requirement: Noches con sus etapas

El sistema SHALL devolver cada noche con inicio, fin, resumen y etapas en orden, de la fuente pedida (`huawei_history` o `simulator`). HRV y su base en ms, FC en latidos por minuto, SpO2 en porcentaje y respiración por minuto. Los valores son estimaciones del dispositivo.

#### Scenario: Valor no medido
- **WHEN** una noche no tiene puntaje de sueño
- **THEN** la respuesta omite el campo, sin 0 ni nulo

#### Scenario: Noche sin etapas
- **WHEN** la noche no tiene tramos guardados
- **THEN** aparece con la lista de etapas vacía

#### Scenario: Noche corregida
- **WHEN** llega una revisión nueva de la misma noche
- **THEN** se devuelve una sola vez, con el resumen y las etapas de la última revisión

### Requirement: Rango por fin de la noche

El sistema SHALL incluir las noches cuyo fin está en `[from, to)`, con un máximo de 31 días y 31 noches por página.

#### Scenario: Cruza la medianoche
- **WHEN** una noche empieza antes de `from` y termina dentro del rango
- **THEN** aparece

#### Scenario: Bordes
- **WHEN** una noche termina justo en `from` y otra justo en `to`
- **THEN** aparece solo la primera

#### Scenario: Dos páginas
- **WHEN** quedan noches después del límite, aunque terminen en el mismo instante
- **THEN** la respuesta trae `nextCursor`, y seguir desde ahí no repite ni saltea noches

### Requirement: Solo datos propios

El sistema MUST responder 404 por una pulsera ajena o inexistente.

#### Scenario: Acceso cruzado
- **WHEN** un usuario pide las noches de la pulsera de otro
- **THEN** responde 404 sin datos

### Requirement: Noche por id

La API SHALL devolver una noche propia con sus etapas y la misma forma que la lista, más su dispositivo y fuente; MUST responder el mismo 404 para una ajena o inexistente.

#### Scenario: Dueño
- **WHEN** Alice pide `GET /v1/sleep/sessions/:id` de una noche de la lista
- **THEN** recibe esa noche igual que en la lista, con `deviceId` y `source`, y sin los valores no medidos

#### Scenario: Otro usuario
- **WHEN** Bob pide la noche de Alice
- **THEN** recibe 404 `SLEEP_SESSION_NOT_FOUND`, igual que con un id que no existe
