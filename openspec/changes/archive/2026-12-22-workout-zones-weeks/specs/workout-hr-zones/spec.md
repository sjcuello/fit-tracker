## ADDED Requirements

### Requirement: FC máxima para las zonas

La FC máxima MUST ser la mayor entre la estimada con Tanaka (208 − 0,7 × edad, redondeada) y la observada. La edad MUST salir del año de nacimiento del Perfil (año actual − año de nacimiento). La observada MUST ser la FC más alta que se repite en al menos 2 minutos seguidos (el menor de los dos máximos) dentro de algún entrenamiento guardado en el teléfono, nunca un minuto suelto ni el máximo del resumen del entrenamiento. El resultado MUST decir su fuente (`estimated` o `observed`, con la fecha) y la versión del algoritmo (`heart-zones@1`). Sin año de nacimiento MUST NOT haber FC máxima ni zonas.

#### Scenario: Estimada por edad
- **WHEN** la persona nació en 1995, estamos en 2026 y ningún entrenamiento pasa de 160 lpm
- **THEN** la FC máxima es 186 (208 − 0,7 × 31 = 186,3), con fuente `estimated`

#### Scenario: Observada más alta
- **WHEN** la estimada es 186 y en un entrenamiento hay dos minutos seguidos con 190 y 192
- **THEN** la FC máxima es 190, con fuente `observed` y la fecha de ese entrenamiento

#### Scenario: Pico suelto
- **WHEN** la estimada es 186 y un solo minuto marca 200, con 150 antes y después
- **THEN** la FC máxima sigue siendo 186

#### Scenario: Sin año de nacimiento
- **WHEN** el Perfil no tiene año de nacimiento
- **THEN** no hay FC máxima ni zonas

### Requirement: Minutos por zona

Cada minuto con FC de un entrenamiento MUST caer en una sola zona según su FC (el medio de su mínima y su máxima) como % de la FC máxima: zona 1 de 50 a menos de 60 %, zona 2 de 60 a menos de 70 %, zona 3 de 70 a menos de 80 %, zona 4 de 80 a menos de 90 %, zona 5 desde 90 %; debajo de 50 %, "debajo de zona 1". Un minuto sin FC MUST contarse como sin dato, nunca en una zona ni como 0. La función MUST ser pura y estar en `packages/algorithms`.

#### Scenario: Límites
- **WHEN** la FC máxima es 190 y los minutos marcan 94, 95, 114, 133, 152 y 171 lpm
- **THEN** quedan 1 debajo de zona 1 y 1 en cada zona de la 1 a la 5

#### Scenario: Minutos sin FC
- **WHEN** un entrenamiento de 19 minutos tiene FC en 18
- **THEN** los minutos por zona suman 18 y hay 1 sin dato
