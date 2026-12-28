# background-runs-check Specification

## Purpose
TBD - created by archiving change background-runs-check. Update Purpose after archive.

## Requirements

### Requirement: Diagnóstico del segundo plano

La documentación MUST explicar que el segundo plano de Android no corre mientras la app está en primer plano (cada turno se pospone 15 min) y cómo comprobar en `logcat` si una corrida se ejecutó o se pospuso.

#### Scenario: «Última» no avanza
- **WHEN** Ajustes → «Última» no cambia en más de 15 min
- **THEN** el README dice que la causa probable es la app en pantalla y qué líneas buscar en `adb logcat` («App is in the foreground» o «Task successfully finished»)
