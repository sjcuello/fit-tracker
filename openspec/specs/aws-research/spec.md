# aws-research Specification

## Purpose
TBD - created by archiving change aws-research. Update Purpose after archive.

## Requirements

### Requirement: Investigación de despliegue en AWS con fuentes

La investigación de la Fase 5 MUST documentar opciones de base de datos, ejecución de NestJS, autenticación, web estática, IaC y control de gasto para una app personal de 2 usuarios, citando para cada dato la página oficial y la fecha de lectura. Un dato sin fuente oficial MUST marcarse como secundario o "sin verificar"; ningún precio ni límite MUST inventarse.

#### Scenario: Producto nombrado por el maestro
- **WHEN** el maestro nombra un producto, paquete o comando de AWS
- **THEN** el documento dice si existe tal como se describe, con su fuente, y si no, cuál es el equivalente vigente

#### Scenario: Dato no verificado
- **WHEN** un precio, límite o comportamiento no se encontró en una fuente oficial
- **THEN** aparece marcado como "SIN VERIFICAR" o "SECUNDARIO", y figura en la lista de lo no verificado del ADR

### Requirement: Costos según la carga real

El documento MUST estimar el costo mensual por componente en reposo, con la carga actual (1 lote cada 15 min por teléfono) y en un peor caso razonable, y MUST mostrar cómo cambia el consumo de una base que duerme según el intervalo de subida.

#### Scenario: Plan gratuito que se pausa
- **WHEN** una opción pausa el servicio en vez de cobrar al pasar una cuota
- **THEN** la tabla indica en qué intervalo de subida se pasa y qué pasa después (servicio caído, plan pago)

### Requirement: Compatibilidad con el repo

La investigación MUST contrastar cada opción con las migraciones SQL canónicas y su runner único, TypeORM con `synchronize=false`, el login propio (ADR 0009), los límites de lote (500 registros, 512 KiB) y el tamaño de la exportación.

#### Scenario: Opción incompatible
- **WHEN** una opción no admite las migraciones, el login o los límites actuales
- **THEN** el documento lo dice con la causa y la descarta o nombra el cambio necesario

### Requirement: Decisión propuesta y autorización

La investigación MUST cerrar con un ADR en estado "Propuesta (pendiente de autorización de Santiago)" y un plan de prueba previa en el que cada paso indique que necesita autorización. Ningún paso MUST ejecutarse como parte de este change.

#### Scenario: Plan de prueba previa
- **WHEN** se lee el plan
- **THEN** cada paso tiene qué se hace, qué se verifica y que requiere autorización, y hay un paso final para desarmar los recursos

#### Scenario: Supuestos del maestro
- **WHEN** un supuesto del maestro sobre AWS no coincide con la documentación vigente
- **THEN** aparece en una lista aparte para que Santiago decida si actualiza el maestro
