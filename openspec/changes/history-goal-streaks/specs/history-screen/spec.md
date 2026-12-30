## ADDED Requirements

### Requirement: Rachas de objetivos

Arriba de los promedios, Historial MUST mostrar "Rachas": una línea por objetivo conocido de ejercicio, calorías y pasos, con la racha actual en días y la mejor. Sin tira de puntos por día (Santiago, 30/12).
- Un día cumple si su valor llega al objetivo que regía al terminar ese día: minutos de los entrenamientos que empezaron ese día, kcal totales del día o pasos totales del día.
- Un día sin datos MUST NOT cortar ni sumar a la racha: nunca cuenta como no cumplido.
- Hoy MUST sumar si ya se cumplió y MUST NOT cortar la racha.
- Los días antes del primer objetivo conocido MUST NOT contar.
- La racha y la mejor MUST contar todos los días desde el primer objetivo conocido, no solo el período.
- Sin ningún objetivo conocido MUST decir "Cargá tus objetivos ›" y abrir Objetivos.
- El lector de pantalla MUST oír una frase por objetivo con la racha y la mejor.

#### Scenario: Día sin datos en medio
- **WHEN** el objetivo de pasos es 8.000 y los días fueron 9.000, sin datos, 8.500
- **THEN** la racha de pasos es de 2 días

#### Scenario: Día no cumplido
- **WHEN** después de dos días cumplidos un día tiene 7.000 pasos con objetivo 8.000
- **THEN** la racha vuelve a 0 y la mejor queda en 2

#### Scenario: Entrenamiento sin duración
- **WHEN** un día tiene un entrenamiento sin duración
- **THEN** ese día queda sin datos para la racha de ejercicio

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega a la línea de pasos
- **THEN** oye "Racha de pasos: 2 días seguidos, la mejor 2"
