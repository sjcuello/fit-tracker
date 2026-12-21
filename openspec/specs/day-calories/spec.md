# day-calories Specification

## Purpose
TBD - created by archiving change day-calories. Update Purpose after archive.

## Requirements

### Requirement: Calorías del día

La web (vista Día) y la app (Hoy) MUST mostrar las calorías del día como la suma de los minutos guardados, en kcal redondeadas (los minutos vienen en cal). Un día sin minutos con calorías MUST mostrarse sin dato, nunca como 0.

#### Scenario: Día con calorías
- **WHEN** los minutos del día suman 207.909 cal
- **THEN** la web y la app muestran 208 kcal

#### Scenario: Día sin calorías
- **WHEN** ningún minuto del día tiene calorías
- **THEN** el recuadro de calorías no muestra un número

### Requirement: Calorías por la API

`GET /v1/metrics/timeseries` MUST aceptar la métrica `calories` y devolver los valores de la pulsera sin convertir, con unidad `cal`, con las mismas reglas de dueño, fuente y rango que las otras métricas.

#### Scenario: Pedir calorías
- **WHEN** el dueño del dispositivo pide `metric=calories` para un día
- **THEN** recibe un punto por minuto con calorías, con `unit` igual a `cal`
