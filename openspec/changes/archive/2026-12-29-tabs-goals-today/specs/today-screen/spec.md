## ADDED Requirements

### Requirement: Objetivos de hoy

Arriba de las casillas, solo en el día de hoy, Hoy MUST mostrar "Objetivos de hoy".

- Calorías y pasos MUST tener una barra de avance con lo hecho contra el objetivo ("35 de 321 kcal").
- Si falta el dato del día, MUST decir "sin datos" con el objetivo, nunca 0.
- Ejercicio y de pie MUST mostrar solo su objetivo, con "el avance se ve en la pulsera". La pulsera no manda ese avance y la app MUST NOT inventarlo.
- Un objetivo nunca recibido MUST NOT mostrarse; sin ninguno, la tarjeta MUST decir "Cargá tus objetivos".
- Tocar la tarjeta MUST abrir Objetivos con "‹ Hoy", y el botón atrás MUST volver a Hoy.
- El lector de pantalla MUST oír cada avance y cada objetivo.

#### Scenario: Con objetivos
- **WHEN** hoy hay 35 kcal y 391 pasos, y los objetivos son 321 kcal, 5.000 pasos, 50 min de ejercicio y 11 h de pie
- **THEN** se lee "35 de 321 kcal", "391 de 5.000 pasos" y "Ejercicio 50 min · De pie 11 h: el avance se ve en la pulsera"

#### Scenario: Otro día
- **WHEN** Hoy muestra un día pasado
- **THEN** no hay "Objetivos de hoy"

#### Scenario: Abrir y volver
- **WHEN** Santiago toca la tarjeta y después el botón atrás
- **THEN** ve Objetivos con "‹ Hoy" y vuelve a Hoy
