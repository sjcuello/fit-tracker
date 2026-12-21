## Why

La Fase 4 del maestro pide controles de privacidad además de la exportación (`data-export`, hecha). Hoy no hay forma de borrar los datos propios: solo a mano en PostgreSQL.

## What Changes

- API: `POST /v1/me/data/delete` borra, en una transacción, los minutos, las noches (con sus etapas), los lotes de sincronización y el perfil del actor del token. Pide en el cuerpo la frase exacta `"borrar mis datos"` y devuelve cuántas filas borró de cada cosa.
- Quedan la cuenta, las pulseras (el teléfono sigue pudiendo enviar), el tema y la sesión.
- Web: "Borrar mis datos" en el menú de la cuenta; pide escribir la frase antes de enviar.
- Ownership: nunca se borra nada de otro usuario (prueba A vs B).
- Fuera de alcance: borrar lo guardado en el teléfono (queda; lo ya enviado no vuelve a subir solo, porque el outbox ya lo dio por enviado), borrar la cuenta, deshacer.

## Capabilities

### New Capabilities
- `data-deletion`: borrar los datos propios desde la web.

### Modified Capabilities
- Ninguna.

## Impact

- `packages/contracts/src/deletion.ts`, `apps/api/src/users/data.controller.ts`, `apps/api/src/app.module.ts`, prueba de integración, `apps/web` (botón en el menú de la cuenta). Sin migración: `DELETE` filtrado por `user_id`; las etapas caen por `ON DELETE CASCADE`.
