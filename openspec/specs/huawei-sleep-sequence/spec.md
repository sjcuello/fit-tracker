# huawei-sleep-sequence Specification

## Purpose
Convertir el archivo `sequence_data` de `SLEEP_DETAILS` en un resumen de sueño y una lista de etapas, sin inventar valores ni aceptar archivos corruptos.

## Requirements

### Requirement: Contenedor sequence_data

El sistema SHALL leer la cabecera (diccionario, tipo, versión) y cada registro con su resumen y detalle, y MUST rechazar con `MALFORMED_SEQUENCE` un registro truncado o bytes sobrantes.

#### Scenario: Registro truncado
- **WHEN** al archivo le falta el último byte del detalle
- **THEN** se rechaza en lugar de devolver un detalle incompleto

#### Scenario: Versión de datos desconocida
- **WHEN** un registro trae versión 9 con un resumen
- **THEN** el resumen se saltea y el registro siguiente se lee bien

### Requirement: Resumen de sueño

El sistema SHALL mapear los campos del diccionario 700013 por id, decodificando enteros, longs y doubles, y SHALL dejar ausente un campo fuera de rango o con la marca `-1.0f`.

#### Scenario: HRV fuera de rango
- **WHEN** `avgHrv` vale 250
- **THEN** el resumen no trae `avgHrv`

### Requirement: Etapas

El sistema SHALL convertir el detalle en segmentos consecutivos con su etapa (1 ligero, 2 REM, 3 profundo, 4 despierto, 5 siesta), salteando registros sin duración, sin etapa, que no sean minutos enteros o de más de un día, y MUST rechazar un registro parcial.

#### Scenario: Registro inválido en el medio
- **WHEN** un registro dura 90 s
- **THEN** se saltea y el segmento siguiente empieza donde terminó el anterior
