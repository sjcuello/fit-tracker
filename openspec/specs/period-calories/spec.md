# period-calories Specification

## Purpose
TBD - created by archiving change period-calories. Update Purpose after archive.

## Requirements

### Requirement: Calorías en el resumen por día

`GET /v1/metrics/daily` MUST traer, para cada día con minutos con calorías, la suma en cal y la cantidad de esos minutos, y para el rango la suma, los minutos y los días con datos. Un día sin minutos con calorías MUST NOT traer calorías, ni siquiera 0.

#### Scenario: Día con calorías
- **WHEN** un día tiene minutos con 1.500 y 2.500 cal
- **THEN** ese día trae 4.000 cal en 2 minutos

#### Scenario: Día sin calorías
- **WHEN** un día tiene pasos pero ningún minuto con calorías
- **THEN** ese día no trae calorías y el total no lo cuenta entre sus días

### Requirement: Calorías en Semana y Mes

La web MUST mostrar en Semana y Mes el promedio de kcal por día con datos (sobre los días con calorías) y una columna "Calorías" en kcal en la tabla día por día, con "—" para los días sin dato.

#### Scenario: Semana con dos días con calorías
- **WHEN** la semana tiene 208 kcal un día, 300 kcal otro y el resto sin calorías
- **THEN** el recuadro muestra 254 kcal como promedio de 2 días, y la tabla muestra "—" en los demás
