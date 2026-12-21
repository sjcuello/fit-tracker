## Why

Santiago preguntó (2026-12-20) qué quedaba solo en la memoria del agente y no en el repo. Había reglas de trabajo guardadas solo en la memoria local de Claude Code, comandos que vivían en archivos temporales y un README desactualizado. Lo que no está en el repo se pierde con otra máquina, otra sesión u otra persona.

## What Changes

- `CLAUDE.md` (herramientas de agente): una change de OpenSpec para cada tarea, también las chicas y las de subagentes; cómo integrar el trabajo de un subagente en worktree; el emulador cuando el moto g84 no está conectado; que un cambio de entidad sin su migración rompe la API de desarrollo.
- `README.md`: la app actual (Hoy, Historial, Ajustes; el segundo plano lee cada 15 min y sube cada 1 h), cómo manejar el teléfono por adb (textos de la pantalla, tocar, forzar el segundo plano), pruebas de integración en un PostgreSQL descartable y dos síntomas nuevos en "Si algo falla".
- Fuera de alcance: scripts nuevos para el teléfono (bastan los comandos de adb).

## Capabilities

### New Capabilities
- `agent-notes`: lo que un agente o una persona necesita para trabajar en el repo, escrito en el repo y no en la memoria local.

### Modified Capabilities
- Ninguna.

## Impact

- `CLAUDE.md`, `README.md`. La memoria local de Claude Code se limpia de lo que pasa al repo.
