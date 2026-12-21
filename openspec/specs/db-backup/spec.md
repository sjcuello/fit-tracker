# db-backup Specification

## Purpose
TBD - created by archiving change db-backup. Update Purpose after archive.

## Requirements

### Requirement: Copia comprobada

El repo SHALL ofrecer un comando que copie la base local a un archivo fuera de git y otro que compruebe la copia restaurándola en una base descartable, y la comprobación MUST NOT escribir en la base local.

#### Scenario: Copia sana
- **WHEN** Santiago corre `pnpm db:backup:local` y después `pnpm db:restore:check`
- **THEN** ve las filas de cada tabla restaurada y "OK" si coinciden con la base local, y el contenedor descartable ya no existe

#### Scenario: Copia rota
- **WHEN** el archivo está cortado o dañado
- **THEN** la comprobación termina con error y no queda ningún contenedor
