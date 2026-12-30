# app-workouts-tab Specification

## Purpose
Pestaña de entrenamientos de la app móvil: minutos por semana, la semana elegida día por día y la lista de sus entrenamientos (o los de un día), con los valores que dio la pulsera y lo no medido como ausente.

## Requirements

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

### Requirement: Detalle del entrenamiento

Debajo del gráfico, la pantalla MUST mostrar un resumen del día elegido y una fila por entrenamiento, en orden de inicio. El resumen MUST decir los minutos, las kcal sumadas (de `calories_raw`, ya en kcal) y cuántos entrenamientos hubo de cada tipo; si a algún entrenamiento le falta la duración o las kcal, el resumen MUST decir que esa suma está incompleta, y si a ninguno le llegó, "Sin datos", nunca 0. Cada fila MUST mostrar el tipo (nombre de la tabla de códigos, o "Tipo desconocido (código N)"), la hora de inicio, la duración en minutos y las kcal. Tocar una fila MUST desplegar el detalle: inicio y fin en hora local, duración con segundos, calorías en kcal, pasos, distancia en km y FC mínima–máxima en lpm, tal como los dio la pulsera (fuente `huawei_history`, tipo `device_estimate`); tocarla de nuevo MUST cerrarlo. Si el día tiene un solo entrenamiento, MUST arrancar desplegado. Cada valor que la pulsera no dio MUST verse como "Sin datos", nunca 0. La pantalla MUST NOT mostrar FC promedio ni valores calculados a partir de los totales, salvo las sumas del resumen.

#### Scenario: Entrenamiento completo
- **WHEN** el día tiene la caminata del 22/12 (tipo 2, 14:50, 110 m) y se despliega su fila
- **THEN** se ve "Caminata al aire libre", su inicio y fin, su duración, sus kcal, sus pasos, "0,11 km" y su FC mínima–máxima

#### Scenario: Valor ausente
- **WHEN** un entrenamiento no trae distancia ni calorías
- **THEN** su fila dice "Sin datos" en lugar de las kcal, y al desplegarla distancia y calorías dicen "Sin datos"

#### Scenario: Día elegido sin entrenamientos
- **WHEN** el día elegido no tiene entrenamientos
- **THEN** el detalle dice "No hay entrenamientos este día."

#### Scenario: Sin entrenamientos en la semana
- **WHEN** no hay ningún entrenamiento en los últimos 7 días
- **THEN** el gráfico no tiene barras y la pantalla dice que no hay entrenamientos en los últimos 7 días

#### Scenario: Muchos entrenamientos en un día
- **WHEN** el día elegido tiene 10 entrenamientos
- **THEN** se ven 10 filas cerradas de una o dos líneas cada una, y el resumen cuenta los 10 por tipo

#### Scenario: Resumen del día
- **WHEN** el día tiene una caminata de 56 min y 120 kcal y unas pesas de 18 min y 50 kcal
- **THEN** el resumen dice 74 min, 170 kcal, 1 caminata al aire libre y 1 levantamiento de pesas

#### Scenario: Kcal faltantes en el resumen
- **WHEN** uno de los entrenamientos del día no trae kcal
- **THEN** el resumen suma las kcal de los otros y dice que falta la de alguno

#### Scenario: Un solo entrenamiento
- **WHEN** el día elegido tiene un solo entrenamiento
- **THEN** su fila arranca desplegada

#### Scenario: Lector de pantalla en una fila
- **WHEN** un lector de pantalla llega a una fila
- **THEN** la lee como botón con el tipo, la hora, la duración y las kcal, y si está desplegada o cerrada

### Requirement: FC por minuto del entrenamiento

Dentro del detalle desplegado de cada entrenamiento, la pantalla MUST mostrar una línea con la FC de cada minuto entero entre su inicio y su fin, con líneas guía cada 10 lpm rotuladas,, sacada de los minutos guardados en el teléfono (fuente `huawei_history`, tipo `measured`), rotulada "FC por minuto" y separada del mínimo–máximo del entrenamiento. La FC por minuto MUST leerse de la base local al desplegar el entrenamiento por primera vez, no al abrir la pestaña. Un minuto sin FC MUST cortar la línea, nunca verse como 0 ni unirse a través del hueco. Sin escrituras a la pulsera.

#### Scenario: Minutos con FC
- **WHEN** se despliega un entrenamiento con minutos con FC entre el inicio y el fin
- **THEN** se ve la línea con las horas de inicio y fin y guías cada 10 lpm que cubren de la mínima a la máxima de esos minutos

#### Scenario: Minuto sin FC en el medio
- **WHEN** el minuto 5 de un entrenamiento no tiene FC
- **THEN** la línea se corta en el minuto 5 y sigue desde el 6

#### Scenario: Ningún minuto con FC
- **WHEN** se despliega un entrenamiento sin ningún minuto con FC entre el inicio y el fin
- **THEN** no hay línea y dice "FC por minuto: Sin datos"

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega a la línea
- **THEN** lee la mínima y la máxima de esos minutos y cuántos minutos tienen datos

#### Scenario: Abrir la pestaña con muchos entrenamientos
- **WHEN** la semana tiene 50 entrenamientos y se abre la pestaña
- **THEN** no se lee la FC por minuto de ninguno hasta que se despliega su fila

### Requirement: Solo los datos de este teléfono

La pantalla MUST mostrar solo los entrenamientos de la pulsera vinculada guardados en la base local del teléfono, sin pedir datos a la API. Lo que cada cuenta ve del servidor ya está cubierto por el ownership de `GET /v1/workouts` (`workout-screens`).

#### Scenario: Otra cuenta en el servidor
- **WHEN** Bob tiene entrenamientos en la API y Alice abre la pestaña en su teléfono
- **THEN** Alice ve solo los entrenamientos de su base local, nunca los de Bob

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

### Requirement: Comparar con los propios entrenamientos

En el detalle de cada entrenamiento con duración y tipo, la pantalla MUST compararlo por duración con los entrenamientos anteriores del mismo tipo (mismo `activity_code`, inicio anterior, con duración) de todo lo guardado en el teléfono: "Primer entrenamiento de este tipo" si no hay anteriores; "El más largo de este tipo hasta ahora (N en total)" si dura más que todos; si no, "X min más que tu promedio de este tipo (N anteriores)" o "X min menos…". Un entrenamiento sin duración o sin tipo MUST NOT compararse. Sin medallas ni premios.

#### Scenario: Primero de su tipo
- **WHEN** las pesas del 22/12 son el primer levantamiento de pesas guardado
- **THEN** se lee "Primer entrenamiento de este tipo"

#### Scenario: El más largo
- **WHEN** la caminata de 14:50 (56 min) sigue a la de 14:28 (13 min)
- **THEN** se lee "El más largo de este tipo hasta ahora (2 en total)"

#### Scenario: Contra el promedio
- **WHEN** una caminata de 20 min sigue a caminatas de 13 y 56 min
- **THEN** se lee "15 min menos que tu promedio de este tipo (2 anteriores)" (promedio 34,5 min, redondeado)

#### Scenario: Sin duración
- **WHEN** un entrenamiento no trae duración
- **THEN** no hay comparación, y como anterior no cuenta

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
