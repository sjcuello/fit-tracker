## MODIFIED Requirements

### Requirement: Inicio de la app en Hoy

Con sesión, la app MUST abrir en "Hoy", con las pestañas Hoy, Historial, Ejercicio, Pulsera y Yo abajo. El diagnóstico MUST estar dentro de Pulsera.

#### Scenario: Apertura
- **WHEN** se abre la app con sesión guardada
- **THEN** se ve el día de hoy con pasos, FC y sueño, el botón "Actualizar" y el estado de envío

#### Scenario: Botón Atrás
- **WHEN** se toca Atrás de Android en Historial, Ejercicio, Pulsera o Yo
- **THEN** vuelve a Hoy; en Hoy, sale de la app

#### Scenario: Sin cambios de datos
- **WHEN** se usa "Actualizar", el segundo plano o el diagnóstico
- **THEN** hacen lo mismo que antes del rediseño
