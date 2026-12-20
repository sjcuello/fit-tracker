# sync-contract Specification

## Purpose
Definir una sola vez qué manda el teléfono y qué acepta el servidor.

## Requirements

### Requirement: Lote válido

El contrato SHALL aceptar entre 1 y 500 registros tipados y MUST rechazar campos desconocidos, incluido un `userId`.

#### Scenario: Identidad en el payload
- **WHEN** el lote trae `userId`
- **THEN** se rechaza

### Requirement: Ausente no es cero

El contrato SHALL representar lo no medido omitiendo el campo, y MUST rechazar `null`, FC 0 y SpO2 0.

#### Scenario: Cero pasos
- **WHEN** un minuto trae `stepsDelta` 0 y no trae SpO2
- **THEN** se conserva el 0 y la SpO2 sigue ausente

### Requirement: Forma canónica

El sistema SHALL producir el mismo texto para el mismo contenido sin importar el orden de las claves.

#### Scenario: Claves en otro orden
- **WHEN** dos lotes difieren solo en el orden de las claves
- **THEN** su forma canónica es idéntica
