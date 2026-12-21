## ADDED Requirements

### Requirement: Secciones de producto

La web SHALL organizarse en las secciones Hoy, Tendencias y Ajustes, cada una con su dirección (`#hoy/<fecha>`, `#tendencias/<semana|mes>/<fecha>`, `#ajustes`), de modo que atrás, adelante y recargar mantengan la sección, el período y la fecha. Una dirección desconocida o una fecha inválida MUST mostrar Hoy.

#### Scenario: Volver atrás
- **WHEN** se pasa de Hoy del 20/12 a Tendencias y se vuelve atrás
- **THEN** se ve otra vez el 20/12 en Hoy

#### Scenario: Dirección inválida
- **WHEN** se abre `#hoy/ayer`
- **THEN** se muestra el día de hoy

### Requirement: Desarrollo separado

Las herramientas de desarrollo (pulsera y fuente libres, simulador, recarga manual, usuarios simulados) MUST aparecer solo en la versión de desarrollo de la web, en la sección Desarrollo o en un bloque plegado del login, nunca en Hoy, Tendencias ni Ajustes. La versión de producción MUST NOT mostrar ni abrir la sección Desarrollo.

#### Scenario: Versión de producción
- **WHEN** se abre `#desarrollo` en la versión de producción
- **THEN** se muestra Hoy y no hay enlace a Desarrollo

#### Scenario: Elegir el simulador
- **WHEN** en Desarrollo se elige la pulsera simulada
- **THEN** Hoy y Tendencias muestran sus datos con el aviso de datos simulados arriba de todo

### Requirement: Pulsera por defecto

Sin una elección guardada en el navegador, la web SHALL mostrar la pulsera real usada más recientemente y solo la simulada cuando no hay otra. Con más de una pulsera real, Ajustes SHALL permitir elegir cuál mirar.

#### Scenario: Pulsera real y simulador
- **WHEN** la cuenta tiene la Band 10 y el simulador
- **THEN** Hoy muestra la Band 10 sin preguntar
