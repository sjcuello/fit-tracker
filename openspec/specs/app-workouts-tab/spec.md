# app-workouts-tab Specification

## Purpose
Pestaña de entrenamientos de la app móvil: la semana de entrenamiento en un gráfico y el detalle de los entrenamientos de un día, con los valores que dio la pulsera y lo no medido como ausente.

## Requirements

### Requirement: Pestaña de entrenamientos

La app MUST tener una cuarta pestaña abajo, entre Historial y Ajustes, que abre la pantalla "Entrenamientos" con los datos de la base local del teléfono, sin red. El botón atrás de Android MUST volver a Hoy desde esa pestaña.

#### Scenario: Abrir la pestaña
- **WHEN** el usuario toca la pestaña de entrenamientos
- **THEN** ve la pantalla "Entrenamientos" con el gráfico de los últimos 7 días y el detalle de hoy, aunque el teléfono no tenga red

#### Scenario: Atrás
- **WHEN** está en la pestaña de entrenamientos y aprieta atrás
- **THEN** vuelve a Hoy

### Requirement: Gráfico de 7 días

La pantalla MUST mostrar una columna por cada uno de los últimos 7 días locales (hoy a la derecha) cuya altura es la suma de las duraciones (`duration_seconds`, fuente `huawei_history`, tipo `device_estimate`) de los entrenamientos que empezaron ese día, en minutos, con la escala de 0 al día con más minutos. Un entrenamiento MUST contarse en el día local de su inicio. La duración MUST salir solo de la pulsera, nunca de fin menos inicio.

#### Scenario: Semana con entrenamientos
- **WHEN** hay entrenamientos en los últimos 7 días
- **THEN** cada día con entrenamientos muestra una barra proporcional a sus minutos y la escala va de 0 a los minutos del día con más

#### Scenario: Día sin entrenamientos
- **WHEN** un día no tiene ningún entrenamiento
- **THEN** su columna no tiene barra y su texto dice "sin entrenamientos", nunca "0 min"

#### Scenario: Duración ausente
- **WHEN** un entrenamiento del día no trae duración
- **THEN** la barra suma solo las duraciones que llegaron y el día se marca como incompleto con "!"

#### Scenario: Entrenamiento que cruza medianoche
- **WHEN** un entrenamiento empieza a las 23:40 y termina a las 00:20 del día siguiente
- **THEN** sus minutos cuentan enteros en el día en que empezó

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre el gráfico
- **THEN** cada columna se lee como botón con su día, los minutos y la cantidad de entrenamientos (o "sin entrenamientos"), y si está elegida

### Requirement: Elegir el día

La pantalla MUST mostrar debajo del gráfico el detalle del día elegido; por defecto, hoy. Tocar una columna MUST elegir ese día y marcarla como elegida.

#### Scenario: Por defecto
- **WHEN** se abre la pestaña
- **THEN** el día elegido es hoy y su columna está marcada

#### Scenario: Tocar otro día
- **WHEN** el usuario toca la columna del lunes
- **THEN** la columna del lunes queda marcada y el detalle muestra los entrenamientos del lunes

### Requirement: Detalle del entrenamiento

Para cada entrenamiento del día elegido, en orden de inicio, la pantalla MUST mostrar su tipo (nombre de la tabla de códigos, o "Tipo desconocido (código N)"), inicio y fin en hora local, duración con segundos, calorías en kcal, pasos, distancia en km y FC mínima–máxima en lpm, tal como los dio la pulsera (fuente `huawei_history`, tipo `device_estimate`). Cada valor que la pulsera no dio MUST verse como "Sin datos", nunca 0. La pantalla MUST NOT mostrar FC promedio ni valores calculados a partir de los totales.

#### Scenario: Entrenamiento completo
- **WHEN** el día tiene la caminata del 22/12 (tipo 2, 14:50, 110 m)
- **THEN** se ve "Caminata al aire libre", su inicio y fin, su duración, sus kcal, sus pasos, "0,11 km" y su FC mínima–máxima

#### Scenario: Valor ausente
- **WHEN** un entrenamiento no trae distancia ni calorías
- **THEN** distancia y calorías dicen "Sin datos"

#### Scenario: Día elegido sin entrenamientos
- **WHEN** el día elegido no tiene entrenamientos
- **THEN** el detalle dice "No hay entrenamientos este día."

#### Scenario: Sin entrenamientos en la semana
- **WHEN** no hay ningún entrenamiento en los últimos 7 días
- **THEN** el gráfico no tiene barras y la pantalla dice que no hay entrenamientos en los últimos 7 días

### Requirement: FC por minuto del entrenamiento

Para cada entrenamiento, la pantalla MUST mostrar una curva con la FC mínima y máxima de cada minuto entre su inicio y su fin, sacada de los minutos guardados en el teléfono (fuente `huawei_history`, tipo `measured`), rotulada "FC por minuto" y separada del mínimo–máximo del entrenamiento. Un minuto sin FC MUST verse como sin datos, nunca como 0, y nunca interpolado. Sin escrituras a la pulsera.

#### Scenario: Minutos con FC
- **WHEN** hay minutos con FC entre el inicio y el fin
- **THEN** se ve la curva con las horas de inicio y fin y la escala de la mínima a la máxima de esos minutos

#### Scenario: Ningún minuto con FC
- **WHEN** no hay ningún minuto con FC entre el inicio y el fin
- **THEN** no hay curva y dice "FC por minuto: Sin datos"

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega a la curva
- **THEN** lee la mínima y la máxima de esos minutos y cuántos minutos tienen datos

### Requirement: Solo los datos de este teléfono

La pantalla MUST mostrar solo los entrenamientos de la pulsera vinculada guardados en la base local del teléfono, sin pedir datos a la API. Lo que cada cuenta ve del servidor ya está cubierto por el ownership de `GET /v1/workouts` (`workout-screens`).

#### Scenario: Otra cuenta en el servidor
- **WHEN** Bob tiene entrenamientos en la API y Alice abre la pestaña en su teléfono
- **THEN** Alice ve solo los entrenamientos de su base local, nunca los de Bob
