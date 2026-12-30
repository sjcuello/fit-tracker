## ADDED Requirements

### Requirement: Lector de pantalla

Cada elemento que el lector de pantalla enfoca MUST tener un nombre que se entienda solo, con las unidades dichas en palabras cuando la abreviatura se lee mal (kilocalorías, horas, minutos).
- Un número que no abre nada MUST leerse como texto, nunca como botón ni como "desactivado".
- Un control desactivado MUST serlo de verdad (por ejemplo, un día que todavía no pasó).
- Un grupo de textos que describe una sola cosa (nombre, valor y hora de un objetivo) MUST ser una sola parada.
- Todo lo que se toca MUST tener un área de al menos 48 dp, contando `hitSlop`.

#### Scenario: Casilla de promedio en Historial
- **WHEN** el lector de pantalla llega a la casilla de pasos de Historial
- **THEN** oye "pasos: 3.994, 6 de 6 días" sin "desactivado" ni "doble toque para activar"

#### Scenario: Objetivos de hoy
- **WHEN** el lector de pantalla llega a la tarjeta de objetivos de Hoy
- **THEN** oye las calorías con "kilocalorías" y los pasos, cada uno contra su objetivo
