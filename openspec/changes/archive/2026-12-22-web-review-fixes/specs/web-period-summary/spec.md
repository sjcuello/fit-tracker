## MODIFIED Requirements

### Requirement: Lo que falta se ve

La web MUST mostrar "Sin datos" en todo valor ausente, incluidos los minutos con pasos y las sesiones de sueño de un día sin esos datos, sombrear los días pasados sin datos y decir en cuántos días de los transcurridos hay datos. Los días que todavía no pasaron no cuentan, y el período MUST empezar en su primer día con algún dato. Los promedios MUST usar solo los días con el dato que no son incompletos (con FC en menos de 12 de sus 24 horas) y decir cuántos incompletos dejaron afuera.

#### Scenario: Mes con días sin medir
- **WHEN** 10 días del mes, después del primero con datos, no tienen pasos
- **THEN** el total dice "20 de 30 días", el promedio usa esos 20 y el gráfico sombrea los otros 10

#### Scenario: Día sin datos en la tabla
- **WHEN** un día pasado no tiene pasos ni sueño
- **THEN** sus columnas de minutos con pasos y de sesiones dicen "Sin datos", no "0"

#### Scenario: Mes que empieza a medirse a mitad
- **WHEN** el primer dato del mes es del día 19
- **THEN** la tabla y los gráficos empiezan el 19 y los conteos son "de N días" desde el 19

#### Scenario: Día incompleto
- **WHEN** un día pasado tiene FC en 1 de sus 24 horas
- **THEN** sus pasos cuentan en el total pero no en el promedio, y el detalle dice "1 incompleto afuera"

## ADDED Requirements

### Requirement: Nombres que dicen lo que muestran

Cada tarjeta MUST nombrar lo que muestra su valor: el promedio de la sesión más larga de cada día se llama "Sueño promedio".

#### Scenario: Tarjeta de sueño
- **WHEN** el período tiene noches
- **THEN** la tarjeta dice "Sueño promedio" y su detalle aclara que es la sesión más larga de cada día
