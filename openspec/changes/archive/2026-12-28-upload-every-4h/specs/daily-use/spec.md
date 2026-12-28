## MODIFIED Requirements

### Requirement: Lectura al abrir la app

Al abrir la app o volver a ella con una cuenta real y una pulsera vinculada, la app MUST leer la pulsera si la última lectura terminada tiene más de 15 minutos, y enviar solo si toca según la subida agrupada (`batched-upload`). MUST NOT pedir permisos ni mostrar alertas: si falla, el error legible queda en la píldora de estado y en el registro en vivo.

#### Scenario: Última lectura vieja
- **WHEN** la app vuelve al frente y la última lectura tiene más de 15 minutos
- **THEN** lee la pulsera sin que la persona toque nada, y envía si el último envío fue hace 4 horas o más

#### Scenario: Envío reciente
- **WHEN** la app vuelve al frente, la última lectura tiene más de 15 minutos y el último envío fue hace menos de 4 horas
- **THEN** lee la pulsera, no envía y el registro en vivo dice cuándo es el próximo envío

#### Scenario: Lectura reciente
- **WHEN** la app vuelve al frente y la última lectura tiene menos de 15 minutos
- **THEN** no se conecta a la pulsera

#### Scenario: Pulsera ocupada o lejos
- **WHEN** la lectura automática falla o el segundo plano está usando la pulsera
- **THEN** no aparece ninguna alerta y el detalle queda en el registro en vivo

#### Scenario: Sin cuenta, cuenta inventada o sin pulsera
- **WHEN** no hay sesión, la cuenta es Alice o Bob, o no hay pulsera vinculada
- **THEN** no se conecta a la pulsera
