# diagnostics-screen Specification

## Purpose
TBD - created by archiving change diagnostics-screen. Update Purpose after archive.

## Requirements

### Requirement: Lectura y escritura separadas

La pantalla MUST mostrar en bloques distintos las acciones que solo leen y las que escriben en la pulsera, y cada acción que escribe MUST seguir pidiendo confirmación.

#### Scenario: Acción que escribe
- **WHEN** la persona toca "SpO2 automático"
- **THEN** aparece la confirmación antes de cualquier escritura, igual que hoy

### Requirement: Registro por operación

El registro MUST agrupar las líneas por operación con su título y hora, y MUST distinguir los errores.

#### Scenario: Error en una lectura
- **WHEN** una lectura falla
- **THEN** la línea del error se ve marcada como error dentro del grupo de esa operación

### Requirement: Operación en curso

Mientras una operación corre, la pantalla MUST mostrar cuál es y MUST bloquear las demás acciones.

#### Scenario: Calibración en curso
- **WHEN** la calibración de estrés está midiendo
- **THEN** se ve "Calibrando estrés" con el tiempo que falta y los botones quedan bloqueados
