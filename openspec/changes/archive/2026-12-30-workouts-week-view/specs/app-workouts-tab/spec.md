## MODIFIED Requirements

### Requirement: Pestaña de entrenamientos

La app MUST tener una pestaña "Ejercicio" abajo, entre Historial y Pulsera, que abre la pantalla "Ejercicio" con los datos de la base local del teléfono, sin red. El botón atrás de Android MUST volver a Hoy desde esa pestaña.

#### Scenario: Abrir la pestaña
- **WHEN** el usuario toca la pestaña Ejercicio
- **THEN** ve la pantalla "Ejercicio" con los minutos por semana, "Esta semana" día por día y sus entrenamientos, aunque el teléfono no tenga red

#### Scenario: Atrás
- **WHEN** está en la pestaña Ejercicio y aprieta atrás
- **THEN** vuelve a Hoy

### Requirement: Gráfico de 7 días

La pantalla MUST mostrar arriba "Minutos por semana": una barra por semana (lunes a domingo locales, la actual a la derecha), de las últimas 12, desde la primera con entrenamientos. Con una sola semana MUST NOT mostrarse.
- La altura de cada barra es la suma de las duraciones de los entrenamientos que empezaron esa semana, en minutos (`duration_seconds`, fuente `huawei_history`, tipo `device_estimate`).
- La escala va de 0 a la semana con más minutos, y arriba a la derecha MUST decir ese máximo ("máx. 88 min").
- Las barras MUST ser del mismo azul que Historial, y la semana elegida MUST quedar subrayada.
- Debajo, la semana elegida MUST mostrar su resumen ("20 min, 3 entrenamientos · 55 kcal") y una barra por día con sus minutos, sin leyenda.
- Un entrenamiento MUST contarse en el día y la semana locales de su inicio.
- La duración MUST salir solo de la pulsera, nunca de fin menos inicio.

#### Scenario: Semana con entrenamientos
- **WHEN** hay entrenamientos en las últimas 12 semanas
- **THEN** el gráfico empieza en la primera semana con entrenamientos, cada semana con entrenamientos muestra una barra proporcional a sus minutos y arriba se lee el máximo

#### Scenario: Semana sin entrenamientos
- **WHEN** una semana no tiene ningún entrenamiento
- **THEN** su barra no se dibuja y su texto dice "sin entrenamientos", nunca "0 min"

#### Scenario: Día sin entrenamientos
- **WHEN** un día de la semana elegida no tiene entrenamientos
- **THEN** no tiene barra ni gris, y su texto dice "sin entrenamientos", nunca "0 min"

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

Por defecto MUST estar elegida la semana actual, y la lista de abajo MUST tener todos sus entrenamientos, cada uno con su día.
- Una semana se elige con ‹ y › o tocando su barra. › MUST estar apagado en la semana actual y ‹ en la primera con entrenamientos.
- Elegir una semana MUST mostrar toda la semana en la lista.
- Tocar un día MUST dejar en la lista solo sus entrenamientos, con su nombre como título y "Toda la semana" para volver.
- Tocar el mismo día otra vez MUST volver a toda la semana.
- Los días que todavía no pasaron MUST NOT poder tocarse.
- Una lista con un solo entrenamiento MUST abrirlo.

#### Scenario: Por defecto
- **WHEN** se abre la pestaña el miércoles 30 y el martes 29 hubo 3 entrenamientos
- **THEN** se ve "Esta semana" y la lista "Entrenamientos" con los 3, cada uno con "mar 29"

#### Scenario: Tocar otra semana
- **WHEN** el usuario toca ‹ o la barra de la semana del 21/12
- **THEN** la semana queda elegida, la tira muestra sus 7 días y la lista sus entrenamientos

#### Scenario: Tocar otro día
- **WHEN** el usuario toca el martes 29
- **THEN** la lista muestra solo los entrenamientos del martes con el título "Martes 29", y "Toda la semana" vuelve a la semana

### Requirement: Minutos de intensidad de la semana

Debajo del resumen de la semana elegida, la pantalla MUST mostrar "Minutos de intensidad: N" (el equivalente) y "La OMS sugiere 150 por semana" como dato, sin metas, barras de progreso ni premios.
- Con 0, MUST decir por qué: "Ningún minuto llegó a N lpm, donde empieza la intensidad moderada" si hay minutos con FC, o "Los entrenamientos no tienen FC".
- Hay un plegable "¿Cómo se calcula?", cerrado al abrir la pantalla.
- El plegable MUST decir:
  - los moderados y los vigorosos, con los lpm de cada umbral;
  - que solo cuenta minutos dentro de entrenamientos;
  - la referencia completa de la OMS (150 moderados o 75 vigorosos).
- Sin año de nacimiento MUST NOT mostrar minutos de intensidad.

#### Scenario: Semana con entrenamientos
- **WHEN** la semana elegida tiene entrenamientos con FC y hay FC máxima
- **THEN** se lee "Minutos de intensidad: N" y "La OMS sugiere 150 por semana", y al abrir "¿Cómo se calcula?" los moderados, los vigorosos y los umbrales en lpm

#### Scenario: Intensidad cero
- **WHEN** ningún minuto con FC de la semana llegó al umbral moderado de 120 lpm
- **THEN** se lee "Minutos de intensidad: 0" y "Ningún minuto llegó a 120 lpm, donde empieza la intensidad moderada"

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
- Con carga 0 y sin minutos faltantes, MUST decir "Ningún minuto llegó a la zona 1 (N lpm)".
- Sin año de nacimiento o sin entrenamientos en la semana MUST NOT mostrar carga.

#### Scenario: Sin historia suficiente
- **WHEN** la semana elegida es la del 21/12 y el primer entrenamiento es del 22/12
- **THEN** se ve su carga y "Se va a poder comparar con tus 4 semanas anteriores desde la semana del 18/1"

#### Scenario: Con historia
- **WHEN** hay 4 semanas anteriores completas
- **THEN** se ve la carga, el promedio de las 4 anteriores y "más baja", "parecida" o "más alta que lo habitual"
