## Decisiones

Exposición, login e imagen: actualización 2026-12-20 de `docs/adr/0007-api-local-migraciones-y-auth-dev.md`.

- **Solo se montan las carpetas `src`, en lectura.** Montar el repo entero mezclaría `node_modules` de macOS y Linux.
- **Espera por salud, no por tiempo**: la API arranca con PostgreSQL sano y la web con la API sana.
- **Una base sin migrar no impide arrancar**: migrar es un paso explícito, y el simulador indica el comando que falta.
