## ADDED Requirements

### Requirement: Cambio de objetivos sin lectura

Con la conexión permanente, cuando la pulsera manda `07/0f` con `01:03` (lo manda al cambiar objetivos en ella), la app MUST NOT leer la pulsera y MUST anotarlo en el registro. Con cualquier otro valor de `07/0f`, la app MUST leerla como antes.

#### Scenario: Objetivo cambiado en la pulsera
- **WHEN** llega `07/0f` con `01:03`
- **THEN** el registro dice "objetivos cambiados (07/0f 01:03), sin lectura" y no hay lectura

#### Scenario: Fin de un entrenamiento
- **WHEN** llega `07/0f` con `01:08`
- **THEN** la app lee la pulsera y arma el resumen del entrenamiento
