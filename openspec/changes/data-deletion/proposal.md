## Why

La Fase 4 del maestro pide controles de privacidad además de la exportación (`data-export`, hecha). Hoy no hay forma de borrar los datos propios: solo a mano en PostgreSQL.

## What Changes

- API: borrar los datos de salud propios (minutos, noches, lotes de sincronización) del actor del token, con confirmación explícita; la cuenta y las pulseras quedan, o se borran también si se pide.
- Web: botón "Borrar mis datos" en el menú de la cuenta, con confirmación escrita.
- Ownership: nunca se borra nada de otro usuario (prueba A vs B).
- Fuera de alcance: borrar en la app del teléfono (la base local queda; se documenta), deshacer.

## Capabilities

### New Capabilities
- `data-deletion`: borrar los datos propios desde la web.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/api` (endpoint y prueba de integración), `packages/contracts`, `apps/web`. Sin migración si alcanza con `DELETE` filtrado por usuario.
