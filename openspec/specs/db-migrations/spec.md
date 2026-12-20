# db-migrations Specification

## Purpose
Que el esquema de PostgreSQL sea el mismo en cada entorno y salga de un solo lugar.

## Requirements

### Requirement: Una vez y completa

El runner SHALL aplicar cada archivo una sola vez, en orden y en su transacción, también con dos corridas simultáneas.

#### Scenario: Archivo con error
- **WHEN** una sentencia del archivo falla
- **THEN** no queda nada de ese archivo y se puede corregir y reintentar

### Requirement: Historia inmutable

El runner MUST fallar si un archivo aplicado cambió o falta.

#### Scenario: Archivo modificado
- **WHEN** cambia el contenido de una migración ya aplicada
- **THEN** la corrida falla sin tocar el esquema
