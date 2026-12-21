# band-unpair Specification

## Purpose
TBD - created by archiving change band-unpair. Update Purpose after archive.

## Requirements

### Requirement: Desvincular con confirmación

La app SHALL permitir desvincular la pulsera desde Ajustes solo después de un diálogo que explique las consecuencias, y MUST NOT escribir en la pulsera ni borrar los datos ya leídos.

#### Scenario: Confirmar
- **WHEN** Santiago toca "Desvincular la pulsera" y confirma
- **THEN** la app borra la clave de la sesión, deja de leer la pulsera y lo ya leído sigue en el teléfono y pendiente de envío

#### Scenario: Cancelar
- **WHEN** toca "Desvincular la pulsera" y cancela
- **THEN** no cambia nada y la pulsera se sigue leyendo

#### Scenario: Sin pulsera vinculada
- **WHEN** no hay una pulsera vinculada
- **THEN** Ajustes lo dice y no muestra el botón
