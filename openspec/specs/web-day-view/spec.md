# web-day-view Specification

## Purpose
Ver un día propio sin que lo no medido parezca un cero.

## Requirements

### Requirement: Huecos visibles

La web SHALL cortar la línea y sombrear todo tramo de más de 5 minutos sin datos, y MUST NOT mostrarlo como 0.

#### Scenario: Pulsera cargando
- **WHEN** faltan 50 minutos de datos
- **THEN** la línea se interrumpe, la zona queda sombreada y el resumen de FC indica en cuántas horas hubo FC

#### Scenario: Día sin datos
- **WHEN** no hay ninguna muestra
- **THEN** lo dice en texto, sin gráficos ni totales en 0

### Requirement: Día del usuario

La web SHALL calcular el día en la zona horaria del usuario.

#### Scenario: Cambio de hora
- **WHEN** el día tiene 23 o 25 horas
- **THEN** el gráfico cubre exactamente esas horas

### Requirement: Origen visible

La web MUST avisar cuando los datos son simulados y MUST NOT combinar fuentes.

#### Scenario: Fuente simulada
- **WHEN** se elige la fuente simulada
- **THEN** aparece un aviso fijo de que no son mediciones

### Requirement: Accesible

Cada gráfico SHALL poder leerse con teclado y tener una tabla equivalente por hora.

#### Scenario: Flechas
- **WHEN** el gráfico tiene foco y se usan las flechas
- **THEN** se anuncia el valor y la hora de cada punto

### Requirement: Errores con salida

La web SHALL distinguir API caída, sesión vencida y pedido rechazado.

#### Scenario: Sesión vencida
- **WHEN** la API responde 401
- **THEN** vuelve a la elección de usuario y explica el motivo

### Requirement: Textos sin jerga

Los textos de la vista MUST evitar términos internos como "fuente".

#### Scenario: Día sin datos
- **WHEN** el día no tiene datos
- **THEN** dice "No hay datos para este día" y aclara que no significa 0
