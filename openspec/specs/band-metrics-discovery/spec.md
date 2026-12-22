# band-metrics-discovery Specification

## Purpose
TBD - created by archiving change band-metrics-discovery. Update Purpose after archive.

## Requirements

### Requirement: Capacidad con evidencia

Cada métrica MUST quedar en `DEVICE_CAPABILITIES.md` con su estado y evidencia física, y MUST NOT mostrarse como 0 si no hay dato.

#### Scenario: Capacidad con evidencia
- **WHEN** la pulsera no entrega SpO2 tras activarla
- **THEN** queda registrado con evidencia y la app sigue mostrando "—"
