## ADDED Requirements

### Requirement: Valores de referencia en cada tarjeta

Las tarjetas Pasos, Calorías, Sueño, Frecuencia cardíaca, Estrés y SpO2 de Hoy MUST tener un ⓘ arriba a la derecha que abre y cierra, dentro de la tarjeta, sus valores de referencia con la fuente y "Referencias generales, no un diagnóstico".
- Donde la fuente cambia con la edad (pasos, sueño, FC máxima), MUST usar la edad del año de nacimiento de Perfil. Sin año de nacimiento, MUST mostrar los rangos de todas las edades.
- MUST NOT usar el IMC: no cambia ninguno de estos rangos.
- La FC máxima MUST ser la misma estimación que usan las zonas de Ejercicio (208 − 0,7 × edad).
- El ⓘ MUST medir 48 dp para tocar, y el lector de pantalla MUST oírlo como botón "Valores de referencia de <tarjeta>", con su estado abierto o cerrado.

#### Scenario: Pasos a los 32 años
- **WHEN** el año de nacimiento da 32 años y Santiago toca el ⓘ de Pasos
- **THEN** lee "Para tu edad (32), el beneficio para la salud sigue subiendo hasta unos 8.000 a 10.000 pasos por día" y la fuente

#### Scenario: Sin año de nacimiento
- **WHEN** no hay año de nacimiento y se abre el ⓘ de Sueño
- **THEN** dice "De 7 a 9 horas por noche entre los 18 y los 64 años; de 7 a 8 desde los 65"

#### Scenario: FC máxima
- **WHEN** la edad es 32 y se abre el ⓘ de Frecuencia cardíaca
- **THEN** dice "Máxima estimada para tu edad: 186 lpm"
