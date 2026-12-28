# hosting-comparison Specification

## Purpose
TBD - created by archiving change hosting-comparison. Update Purpose after archive.

## Requirements

### Requirement: Comparación de alojamiento con fuentes oficiales

La comparación MUST cubrir al menos un VPS por proveedor nombrado, Railway y la propuesta de AWS del ADR 0013, con precio mensual, memoria, disco, regiones (si hay alguna en Sudamérica) y precio de respaldos. Cada dato MUST citar la página oficial y la fecha de lectura; un dato que no salga de una página oficial MUST marcarse "SIN VERIFICAR".

#### Scenario: Página oficial que no carga
- **WHEN** la página oficial de un proveedor no se pudo leer
- **THEN** sus datos aparecen como "SIN VERIFICAR" y el documento dice que la página no cargó

#### Scenario: Precio distinto por región
- **WHEN** la página oficial dice que el precio o la transferencia cambian según la región
- **THEN** el documento lo anota para la región que se propone usar

### Requirement: Trabajo que exige cada camino

La comparación MUST decir, para cada camino, qué hay que cambiar en el repo (código, intervalo de subida, auth, HTTPS, respaldos) y qué mantenimiento queda a cargo de Santiago.

#### Scenario: Camino sin cambios de código
- **WHEN** un camino corre el `docker compose` actual
- **THEN** el documento lista igual lo que falta para producción: HTTPS, respaldos fuera del servidor, actualizaciones y la autorización para alojar datos de salud en un tercero

### Requirement: Recomendación sin ejecutar nada

El documento MUST cerrar con una recomendación y las decisiones pendientes de Santiago. Ningún paso MUST crear cuentas, recursos ni credenciales como parte de este change.

#### Scenario: Decisión pendiente
- **WHEN** se lee la recomendación
- **THEN** cada acción que crea recursos o sube datos de salud indica que requiere autorización de Santiago
