## MODIFIED Requirements

### Requirement: Pestaña de entrenamientos

La app MUST tener una cuarta pestaña abajo, entre Historial y Ajustes, que abre la pantalla "Ejercicio" con los datos de la base local del teléfono, sin red. El botón atrás de Android MUST volver a Hoy desde esa pestaña.

#### Scenario: Abrir la pestaña
- **WHEN** el usuario toca la pestaña Ejercicio
- **THEN** ve la pantalla "Ejercicio" con el gráfico de las últimas 12 semanas y el detalle de hoy, aunque el teléfono no tenga red

#### Scenario: Atrás
- **WHEN** está en la pestaña Ejercicio y aprieta atrás
- **THEN** vuelve a Hoy

### Requirement: Gráfico de 7 días

La pantalla MUST mostrar arriba una barra por cada una de las últimas 12 semanas (lunes a domingo locales, la actual a la derecha).
- La altura de cada barra es la suma de las duraciones de los entrenamientos que empezaron esa semana, en minutos (`duration_seconds`, fuente `huawei_history`, tipo `device_estimate`).
- La escala va de 0 a la semana con más minutos, y arriba a la derecha MUST decir ese máximo ("máx. 88 min").
- Debajo MUST mostrar los 7 días de la semana elegida, con un círculo por día con entrenamientos cuyo tamaño crece con sus minutos.
- Un entrenamiento MUST contarse en el día y la semana locales de su inicio.
- La duración MUST salir solo de la pulsera, nunca de fin menos inicio.

#### Scenario: Semana con entrenamientos
- **WHEN** hay entrenamientos en las últimas 12 semanas
- **THEN** cada semana con entrenamientos muestra una barra proporcional a sus minutos, la escala va de 0 a los minutos de la semana con más y arriba se lee ese máximo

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

### Requirement: Zonas de FC en el detalle

Dentro del detalle desplegado de un entrenamiento, la línea "FC por minuto" MUST pintar cada tramo con el color de la zona de su minuto.
- Debajo MUST haber una barra con los minutos en cada zona, rotulada con números (no solo con colores), más los minutos debajo de zona 1 y los sin dato.
- Si todos los minutos con FC quedaron debajo de la zona 1, en lugar de la barra y las zonas en 0 MUST decir "Todo por debajo de la zona 1 (menos de N lpm): esfuerzo suave", más los minutos sin dato.
- La pantalla MUST decir en una línea la FC máxima usada y su fuente ("estimada por edad", con "puede errar unos 10 lpm", u "observada el <fecha>").
- Sin año de nacimiento MUST decir cómo cargarlo en Ajustes → Perfil y mostrar la línea sin zonas.
- El año de nacimiento MUST guardarse en el teléfono cada vez que el Perfil se lee o se guarda, para que las zonas anden sin red.

#### Scenario: Con año de nacimiento
- **WHEN** se despliega las pesas del 22/12 con FC máxima 186 estimada
- **THEN** la línea va pintada por zona, la barra dice los minutos de cada zona y se lee "FC máxima 186 lpm, estimada por edad, puede errar unos 10 lpm"

#### Scenario: Todo debajo de zona 1
- **WHEN** se despliega un entrenamiento con FC entre 65 y 88 lpm y FC máxima 186
- **THEN** no hay barra ni zonas en 0 y se lee "Todo por debajo de la zona 1 (menos de 93 lpm): esfuerzo suave"

#### Scenario: Sin año de nacimiento
- **WHEN** el Perfil nunca tuvo año de nacimiento
- **THEN** la línea se ve sin zonas y dice cómo cargarlo

#### Scenario: Sin red
- **WHEN** el Perfil se cargó una vez y después el teléfono no tiene red
- **THEN** las zonas se ven igual

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega a la barra de zonas
- **THEN** lee los minutos de cada zona, los de debajo de zona 1, los sin dato y la FC máxima con su fuente

### Requirement: Minutos de intensidad de la semana

Debajo del resumen de la semana elegida, la pantalla MUST mostrar "Minutos de intensidad: N" (el equivalente) y "La OMS sugiere 150 por semana" como dato, sin metas, barras de progreso, rachas ni premios.
- Hay un plegable "¿Cómo se calcula?", cerrado al abrir la pantalla.
- El plegable MUST decir:
  - los moderados y los vigorosos, con los lpm de cada umbral;
  - que solo cuenta minutos dentro de entrenamientos;
  - la referencia completa de la OMS (150 moderados o 75 vigorosos).
- Sin año de nacimiento MUST NOT mostrar minutos de intensidad.

#### Scenario: Semana con entrenamientos
- **WHEN** la semana elegida tiene entrenamientos con FC y hay FC máxima
- **THEN** se lee "Minutos de intensidad: N" y "La OMS sugiere 150 por semana", y al abrir "¿Cómo se calcula?" los moderados, los vigorosos y los umbrales en lpm

#### Scenario: Sin año de nacimiento
- **WHEN** no hay año de nacimiento en el teléfono
- **THEN** no hay minutos de intensidad

#### Scenario: Semana sin entrenamientos
- **WHEN** la semana elegida no tiene entrenamientos
- **THEN** no se muestran minutos de intensidad, nunca "0"

### Requirement: Carga de la semana

Debajo de los minutos de intensidad, la pantalla MUST mostrar la carga de la semana elegida.
- Si se puede comparar, MUST decir si fue más baja, parecida o más alta que el promedio de las 4 semanas anteriores, con ese promedio.
- Si todavía no se puede comparar, MUST decir desde qué semana se podrá.
- La fórmula MUST explicarse en palabras dentro de "¿Cómo se calcula?": cada minuto suma el número de su zona y debajo de la zona 1 no suma (TRIMP de Edwards).
- MUST NOT dar consejos de entrenamiento ni hablar de riesgo de lesión.
- Si algún minuto de los entrenamientos de la semana no tiene FC, MUST decir que la carga está incompleta.
- Sin año de nacimiento o sin entrenamientos en la semana MUST NOT mostrar carga.

#### Scenario: Sin historia suficiente
- **WHEN** la semana elegida es la del 21/12 y el primer entrenamiento es del 22/12
- **THEN** se ve su carga y "Se va a poder comparar con tus 4 semanas anteriores desde la semana del 18/1"

#### Scenario: Con historia
- **WHEN** hay 4 semanas anteriores completas
- **THEN** se ve la carga, el promedio de las 4 anteriores y "más baja", "parecida" o "más alta que lo habitual"
