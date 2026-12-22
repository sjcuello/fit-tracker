## MODIFIED Requirements

### Requirement: Gráfico de 7 días

La pantalla MUST mostrar arriba una barra por cada una de las últimas 12 semanas (lunes a domingo locales, la actual a la derecha) cuya altura es la suma de las duraciones (`duration_seconds`, fuente `huawei_history`, tipo `device_estimate`) de los entrenamientos que empezaron esa semana, en minutos, con la escala de 0 a la semana con más minutos. Debajo MUST mostrar los 7 días de la semana elegida, con un círculo por día con entrenamientos cuyo tamaño crece con sus minutos. Un entrenamiento MUST contarse en el día y la semana locales de su inicio. La duración MUST salir solo de la pulsera, nunca de fin menos inicio.

#### Scenario: Semana con entrenamientos
- **WHEN** hay entrenamientos en las últimas 12 semanas
- **THEN** cada semana con entrenamientos muestra una barra proporcional a sus minutos y la escala va de 0 a los minutos de la semana con más

#### Scenario: Semana sin entrenamientos
- **WHEN** una semana no tiene ningún entrenamiento
- **THEN** su barra no se dibuja y su texto dice "sin entrenamientos", nunca "0 min"

#### Scenario: Día sin entrenamientos
- **WHEN** un día de la semana elegida no tiene entrenamientos
- **THEN** se ve un punto chico gris y su texto dice "sin entrenamientos", nunca "0 min"

#### Scenario: Duración ausente
- **WHEN** un entrenamiento no trae duración
- **THEN** su semana y su día suman solo las duraciones que llegaron y se marcan como incompletos

#### Scenario: Entrenamiento que cruza medianoche
- **WHEN** un entrenamiento empieza el domingo a las 23:40 y termina el lunes a las 00:20
- **THEN** sus minutos cuentan enteros en el domingo y en la semana de ese domingo

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre las semanas y los días
- **THEN** cada semana y cada día se leen como botón con sus fechas, los minutos y la cantidad de entrenamientos (o "sin entrenamientos"), y si están elegidos

### Requirement: Elegir el día

La pantalla MUST mostrar debajo de los días el detalle del día elegido; por defecto, la semana actual y hoy. Tocar una semana MUST elegirla y elegir su último día con entrenamientos, o su domingo (hoy si es la actual) si no tiene. Tocar un día MUST elegir ese día. Lo elegido MUST verse marcado.

#### Scenario: Por defecto
- **WHEN** se abre la pestaña
- **THEN** están elegidas la semana actual y hoy

#### Scenario: Tocar otra semana
- **WHEN** el usuario toca una semana pasada cuyo último entrenamiento fue el miércoles
- **THEN** la semana queda marcada, la tira muestra sus 7 días y el detalle, el miércoles

#### Scenario: Tocar otro día
- **WHEN** el usuario toca el lunes de la semana elegida
- **THEN** el lunes queda marcado y el detalle muestra los entrenamientos del lunes

## ADDED Requirements

### Requirement: Zonas de FC en el detalle

Dentro del detalle desplegado de un entrenamiento, la línea "FC por minuto" MUST pintar cada tramo con el color de la zona de su minuto, y debajo MUST haber una barra con los minutos en cada zona, rotulada con números (no solo con colores), más los minutos debajo de zona 1 y los sin dato. La pantalla MUST decir la FC máxima usada y su fuente ("estimada por edad" u "observada el <fecha>") y que es una estimación. Sin año de nacimiento MUST decir "Cargá tu año de nacimiento en Ajustes → Perfil para ver las zonas" y mostrar la línea sin zonas. El año de nacimiento MUST guardarse en el teléfono cada vez que el Perfil se lee o se guarda, para que las zonas anden sin red.

#### Scenario: Con año de nacimiento
- **WHEN** se despliega las pesas del 22/12 con FC máxima 186 estimada
- **THEN** la línea va pintada por zona, la barra dice los minutos de cada zona y se lee "FC máxima 186 lpm, estimada por edad"

#### Scenario: Sin año de nacimiento
- **WHEN** el Perfil nunca tuvo año de nacimiento
- **THEN** la línea se ve sin zonas y dice cómo cargarlo

#### Scenario: Sin red
- **WHEN** el Perfil se cargó una vez y después el teléfono no tiene red
- **THEN** las zonas se ven igual

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega a la barra de zonas
- **THEN** lee los minutos de cada zona, los de debajo de zona 1, los sin dato y la FC máxima con su fuente
