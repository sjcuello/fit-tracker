# agent-notes Specification

## Purpose
TBD - created by archiving change agent-notes. Update Purpose after archive.

## Requirements

### Requirement: Reglas de trabajo en el repo

Las reglas de trabajo que un agente sigue en este repo MUST estar en `CLAUDE.md` o en el README, y MUST NOT depender solo de la memoria local de una herramienta.

#### Scenario: Sesión nueva
- **WHEN** un agente empieza una sesión en otra máquina, sin memoria previa
- **THEN** encuentra en `CLAUDE.md` que cada tarea lleva su change, cómo integrar el trabajo de un subagente y cuándo usar el emulador

### Requirement: Comandos de desarrollo documentados

El README MUST describir la app como es hoy y los comandos para pruebas de integración en una base descartable, para manejar el teléfono por adb y para los síntomas conocidos de la pila local.

#### Scenario: Contrato cambiado
- **WHEN** alguien cambia `packages/contracts` y la API o la web no ven el cambio
- **THEN** "Si algo falla" le dice que reinicie `api` y `web`
