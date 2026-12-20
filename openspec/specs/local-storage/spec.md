# local-storage Specification

## Purpose
Guardar en el teléfono, cifrado, lo leído de la pulsera, sin perder datos ni adelantar el cursor de sincronización.

## Requirements

### Requirement: Esquema versionado

El sistema SHALL aplicar las migraciones pendientes en orden, cada una en su transacción, registrando la versión en `PRAGMA user_version`, y MUST negarse a abrir una base con una versión más nueva que la de la app.

#### Scenario: Base de una versión futura
- **WHEN** `user_version` es mayor que la cantidad de migraciones conocidas
- **THEN** la apertura falla en lugar de escribir sobre un esquema desconocido

### Requirement: Datos ausentes

El sistema SHALL guardar `NULL` para una métrica no informada y MUST NOT guardar un minuto sin ningún valor o marcado con error.

#### Scenario: Minuto sin medición
- **WHEN** una muestra no trae pasos, calorías, distancia, FC ni SpO2
- **THEN** no se crea fila para ese minuto

### Requirement: Revisión

El sistema SHALL incrementar la revisión de un minuto o una noche solo cuando cambia algún valor.

#### Scenario: Relectura idéntica
- **WHEN** se vuelve a guardar el mismo minuto con los mismos valores
- **THEN** la revisión no cambia

### Requirement: Cursor atómico

El sistema SHALL avanzar el cursor de sincronización en la misma transacción que los datos que cubre, y MUST NOT retrocederlo.

#### Scenario: Lote inválido
- **WHEN** un valor del lote viola una restricción
- **THEN** no queda ningún dato del lote y el cursor sigue donde estaba

#### Scenario: Relectura de una ventana anterior
- **WHEN** se guarda un lote leído hasta antes del cursor actual
- **THEN** el cursor no retrocede

### Requirement: Cifrado en reposo

La app SHALL abrir la base con SQLCipher y una clave aleatoria de 256 bits guardada en el almacén seguro, y MUST NOT permitir el backup del sistema.

#### Scenario: Archivo en disco
- **WHEN** se lee el archivo de la base y su WAL sin la clave
- **THEN** no hay cabecera `SQLite format 3` ni texto del esquema
