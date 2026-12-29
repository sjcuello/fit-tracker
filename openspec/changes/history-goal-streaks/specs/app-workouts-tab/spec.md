## MODIFIED Requirements

### Requirement: Minutos de intensidad de la semana

Debajo del resumen de la semana elegida, la pantalla MUST mostrar "Minutos de intensidad: N" (el equivalente) y "La OMS sugiere 150 por semana" como dato, sin metas, barras de progreso ni premios.
- Hay un plegable "¿Cómo se calcula?", cerrado al abrir la pantalla.
- El plegable MUST decir:
  - los moderados y los vigorosos, con los lpm de cada umbral;
  - que solo cuenta minutos dentro de entrenamientos;
  - la referencia completa de la OMS (150 moderados o 75 vigorosos).
- Sin año de nacimiento MUST NOT mostrar minutos de intensidad.

#### Scenario: Semana con entrenamientos
- **WHEN** la semana elegida tiene entrenamientos con FC y hay FC máxima
- **THEN** se lee "Minutos de intensidad: N" y "La OMS sugiere 150 por semana", y al abrir "¿Cómo se calcula?" los moderados, los vigorosos y los umbrales en lpm

#### Scenario: Sin año de nacimiento
- **WHEN** no hay año de nacimiento en el teléfono
- **THEN** no hay minutos de intensidad

#### Scenario: Semana sin entrenamientos
- **WHEN** la semana elegida no tiene entrenamientos
- **THEN** no se muestran minutos de intensidad, nunca "0"

### Requirement: Comparar con los propios entrenamientos

En el detalle de cada entrenamiento con duración y tipo, la pantalla MUST compararlo por duración con los entrenamientos anteriores del mismo tipo (mismo `activity_code`, inicio anterior, con duración) de todo lo guardado en el teléfono: "Primer entrenamiento de este tipo" si no hay anteriores; "El más largo de este tipo hasta ahora (N en total)" si dura más que todos; si no, "X min más que tu promedio de este tipo (N anteriores)" o "X min menos…". Un entrenamiento sin duración o sin tipo MUST NOT compararse. Sin medallas ni premios.

#### Scenario: Primero de su tipo
- **WHEN** las pesas del 22/12 son el primer levantamiento de pesas guardado
- **THEN** se lee "Primer entrenamiento de este tipo"

#### Scenario: El más largo
- **WHEN** la caminata de 14:50 (56 min) sigue a la de 14:28 (13 min)
- **THEN** se lee "El más largo de este tipo hasta ahora (2 en total)"

#### Scenario: Contra el promedio
- **WHEN** una caminata de 20 min sigue a caminatas de 13 y 56 min
- **THEN** se lee "15 min menos que tu promedio de este tipo (2 anteriores)" (promedio 34,5 min, redondeado)

#### Scenario: Sin duración
- **WHEN** un entrenamiento no trae duración
- **THEN** no hay comparación, y como anterior no cuenta
