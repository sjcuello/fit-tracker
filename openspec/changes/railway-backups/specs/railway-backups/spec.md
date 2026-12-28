## ADDED Requirements

### Requirement: Copia de la base de Railway fuera de Railway
El sistema SHALL ofrecer un comando que copie la base de Railway a `backups/` en la Mac, con un cliente de la misma versión que el servidor y sin escribir contraseñas en la Mac.

#### Scenario: Copia manual
- **WHEN** Santiago corre `pnpm db:backup:railway`
- **THEN** queda un archivo `backups/fit-tracker-railway-<fecha>.dump` legible solo por su dueño, fuera de git

#### Scenario: Copia semanal
- **WHEN** es domingo a las 12:00 y la Mac está prendida (o despierta más tarde)
- **THEN** queda una copia nueva en `~/Backups/fit-tracker` y se borran las de más de 8 semanas

### Requirement: Comprobación de la copia de Railway
El sistema SHALL restaurar una copia de Railway en un PostgreSQL 18 descartable y comparar las filas de cada tabla con Railway, sin escribir en ninguna de las dos bases.

#### Scenario: Copia completa
- **WHEN** Santiago corre `pnpm db:restore:check` y la copia más nueva es de Railway
- **THEN** informa OK si cada tabla tiene las mismas filas que en Railway, y falla con las diferencias si no
