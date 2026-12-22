# workout-hr-zones Specification

## Purpose
TBD - created by archiving change workout-zones-weeks. Update Purpose after archive.

## Requirements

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

### Requirement: Minutos de intensidad

Los minutos de intensidad MUST contarse de los minutos enteros con FC dentro de entrenamientos: moderado si su FC (el medio de su mínima y su máxima) está entre 64 % y menos de 77 % de la FC máxima; vigoroso desde 77 %. El equivalente MUST ser moderados + 2 × vigorosos. Un minuto sin FC MUST NOT sumar. La función MUST ser pura, estar en `packages/algorithms` y declarar su versión (`intensity@1`). Sin FC máxima MUST NOT haber minutos de intensidad.

#### Scenario: Umbrales
- **WHEN** la FC máxima es 200 y los minutos marcan 127, 128, 153, 154 y 190 lpm
- **THEN** hay 2 moderados (128 y 153), 2 vigorosos (154 y 190) y el equivalente es 6

#### Scenario: Sin FC
- **WHEN** un entrenamiento no tiene ningún minuto con FC
- **THEN** suma 0 moderados y 0 vigorosos, y la semana no inventa minutos

### Requirement: Carga de entrenamiento

La carga de un entrenamiento MUST ser el TRIMP de Edwards: la suma de los minutos en cada zona por el número de la zona (1 a 5); los minutos debajo de zona 1 y los sin FC MUST NOT sumar. La carga de una semana MUST ser la suma de la de sus entrenamientos. La comparación MUST dividir la carga de la semana por el promedio de las 4 semanas anteriores (una semana sin entrenamientos cuenta 0) y decir "más baja" si es menor a 0,8, "parecida" de 0,8 a 1,3 y "más alta" si es mayor a 1,3; MUST NOT compararse si el primer entrenamiento guardado es posterior a la cuarta semana anterior (tiene que caer en ella o antes), ni si el promedio es 0. Funciones puras en `packages/algorithms`, versión `training-load@1`.

#### Scenario: TRIMP
- **WHEN** un entrenamiento tiene 10 minutos en zona 1, 5 en zona 3, 2 en zona 5, 4 debajo de zona 1 y 1 sin FC
- **THEN** su carga es 10 × 1 + 5 × 3 + 2 × 5 = 35

#### Scenario: Comparación
- **WHEN** la semana tiene carga 140 y las 4 anteriores 100, 100, 100 y 100
- **THEN** la relación es 1,4 y la semana es "más alta"

#### Scenario: Semana vacía en el medio
- **WHEN** las 4 anteriores son 100, 0, 100 y 100 y la semana tiene 60
- **THEN** el promedio es 75, la relación 0,8 y la semana es "parecida"

#### Scenario: Poca historia
- **WHEN** el primer entrenamiento guardado es del 22/12 y la semana elegida es la del 21/12
- **THEN** no hay comparación
