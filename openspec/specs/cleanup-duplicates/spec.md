# cleanup-duplicates Specification

## Purpose
TBD - created by archiving change cleanup-duplicates. Update Purpose after archive.

## Requirements

### Requirement: Una sola definición por regla compartida

El sistema SHALL definir una sola vez cada regla o utilidad que usan varios paquetes o pantallas (el umbral de día incompleto, el texto de un error, la lectura de la batería, la conversión de hexadecimal a bytes) e importarla donde se usa, sin cambiar el comportamiento ni los textos visibles.

#### Scenario: Umbral de día incompleto
- **WHEN** un día terminado tiene FC en 11 horas
- **THEN** la web y la app lo marcan incompleto con el mismo `INCOMPLETE_DAY_HOURS` de `@fit-tracker/contracts`, y con 12 horas ninguna lo marca

#### Scenario: Texto de un error
- **WHEN** falla una operación con un `Error` o con un valor que no lo es
- **THEN** la app y el almacenamiento muestran su mensaje o su texto, armado por `errorText` de `@fit-tracker/storage`

#### Scenario: Batería en el diagnóstico
- **WHEN** el diagnóstico lee la batería y la pulsera no da un porcentaje
- **THEN** dice "Batería: ? %", leída con `readBatteryPercent` de protocolos

#### Scenario: Copias con otra semántica
- **WHEN** dos funciones se parecen pero difieren (mayúsculas en hexadecimal)
- **THEN** quedan separadas, porque unificarlas cambiaría el resultado

### Requirement: Barrera pública mínima de protocolos

`@fit-tracker/protocols/huawei` SHALL exportar solo lo que importan otros paquetes o sus pruebas; lo interno sigue exportado desde su propio archivo.

#### Scenario: Nombre sin usuarios externos
- **WHEN** un nombre no lo importa ningún paquete ni prueba a través de la barrera
- **THEN** no está en `src/huawei/index.ts`, y el typecheck y las pruebas pasan
