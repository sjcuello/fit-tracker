## ADDED Requirements

### Requirement: Objetivos con lector de pantalla

En Objetivos, el nombre, el anillo, el valor y la hora de cada objetivo MUST ser una sola parada. Los botones − y + MUST decir qué objetivo cambian y cuánto ("Calorías: bajar 10"), y al tocarlos MUST anunciar el valor nuevo con su unidad en palabras. El campo MUST llamarse por su objetivo y su unidad ("De pie: nuevo objetivo, en horas").

#### Scenario: Bajar calorías
- **WHEN** con TalkBack se toca − en Calorías con 321 kcal
- **THEN** se anuncia "310 kilocalorías"
