## Decisiones

Runner, autenticación, validación y ejecución: `docs/adr/0007-api-local-migraciones-y-auth-dev.md`.

- **Registro en una sola sentencia** (`INSERT … ON CONFLICT … WHERE user_id`): dos pedidos a la vez no duplican y el dueño nunca cambia. Se descartó leer y después escribir, que tiene carrera.
- **Firmware ausente no borra el conocido**: ausente es "no lo sé".
- **Una base por archivo de test**, recreada en cada corrida con las migraciones reales; nunca la de desarrollo.
