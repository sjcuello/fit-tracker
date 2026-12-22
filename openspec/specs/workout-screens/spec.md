# workout-screens Specification

## Purpose
TBD - created by archiving change workout-screens. Update Purpose after archive.

## Requirements

### Requirement: Entrenamientos visibles

La app y la web SHALL mostrar cada entrenamiento leído de la pulsera con su inicio, duración y los totales que la pulsera dio, y MUST mostrar como ausente lo que la pulsera no midió.

#### Scenario: Entrenamiento leído
- **WHEN** la pulsera tiene un entrenamiento nuevo y la app la lee y envía
- **THEN** aparece en Historial de la app y en la web con los mismos valores que su pantalla de resumen

#### Scenario: Valor sin medir
- **WHEN** un entrenamiento no trae distancia
- **THEN** la distancia se muestra como "sin dato", nunca 0

### Requirement: Solo el dueño

La API MUST devolver los entrenamientos solo a su dueño, con el mismo 404 para uno ajeno o inexistente.

#### Scenario: Otro usuario
- **WHEN** Bob pide un entrenamiento de Alice
- **THEN** recibe 404, igual que con uno que no existe
