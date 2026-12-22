## ADDED Requirements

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
