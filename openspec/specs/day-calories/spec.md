# day-calories Specification

## Purpose
Calorías de actividad de la pulsera por día y por hora, en la app, la web y la API, y en Hoy el gasto total estimado con el metabolismo basal del perfil.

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

### Requirement: Calorías por hora en Hoy

La tarjeta Calorías de Hoy MUST mostrar un gráfico con una columna por hora del día, con las kcal de esa hora (suma de sus minutos, en cal pasadas a kcal) y la escala de 0 a la hora con más kcal.
- Una hora sin minutos con calorías MUST verse gris, nunca como 0.
- El lector de pantalla MUST oír el máximo, la hora en que fue y cuántas horas tienen datos.

#### Scenario: Mañana con una caminata
- **WHEN** a las 10:48 hay calorías de 00 a 01 y de 09 a 10, y la hora de 09 suma 9 kcal
- **THEN** el gráfico tiene esas columnas, las horas de 02 a 08 en gris y la escala dice 9

#### Scenario: Día sin calorías
- **WHEN** ninguna hora del día tiene calorías
- **THEN** la tarjeta no muestra gráfico ni 0

### Requirement: Gasto total estimado en Hoy

Con altura, peso, año de nacimiento y sexo cargados en el perfil, la tarjeta de Calorías de Hoy MUST mostrar, debajo de las kcal de la pulsera, el gasto total estimado: el metabolismo basal de Mifflin-St Jeor de las horas ya pasadas del día (el día entero si ya terminó) más las kcal de la pulsera, redondeado a decenas y presentado como estimación. Si falta alguno de los cuatro datos o el día no tiene calorías de la pulsera, MUST NOT mostrar un total. El ⓘ de Calorías MUST explicar el cálculo, su margen de error y, si falta algún dato, cuál.

#### Scenario: Perfil completo
- **WHEN** el perfil tiene 175 cm, 80 kg, nacimiento en 1994 y sexo hombre, y la pulsera lleva 208 kcal a las 12:00
- **THEN** la tarjeta dice que el gasto total estimado hasta ahora ronda las 1.080 kcal (870 de basal más 208 de actividad)

#### Scenario: Falta el peso
- **WHEN** el perfil no tiene peso
- **THEN** la tarjeta muestra solo las kcal de la pulsera y el ⓘ dice que para estimar el total hace falta cargar el peso en Yo

#### Scenario: Día sin calorías
- **WHEN** el día no tiene calorías de la pulsera
- **THEN** no se muestra ningún total, aunque el perfil esté completo
