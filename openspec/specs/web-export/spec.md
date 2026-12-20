# web-export Specification

## Purpose
Descargar los datos propios desde la web sin pasos técnicos.

## Requirements

### Requirement: Botón de exportación

La web SHALL mostrar "Exportar mis datos" a quien tiene sesión, y descargar el archivo de `GET /v1/export` sin modificarlo.

#### Scenario: Descarga
- **WHEN** la persona toca el botón
- **THEN** el navegador guarda `fit-tracker-AAAA-MM-DD.json` y el botón dice "Exportando…" mientras tanto

#### Scenario: Falla
- **WHEN** la API no responde, corta la descarga o la rechaza
- **THEN** se muestra el motivo; si la sesión venció, vuelve al login
