# today-screen Specification

## Purpose
Cómo se ordena Hoy en la app: un encabezado compacto, los objetivos de hoy en donas, y el detalle por grupos, cada uno con su gráfico.

## Requirements

### Requirement: Encabezado compacto

Arriba, Hoy MUST mostrar, para la pulsera:

- junto al título, si la conexión permanente está conectada o conectando;
- un botón "Actualizar": el ícono ⟳ sin fondo, con 48 dp para tocar, que el lector anuncia como "Actualizar";
- la fecha elegida ("Martes 29 de diciembre ▾"), que al tocarla abre el calendario del mes, con ‹ y › para cambiar de mes;
- la tira de la semana (L a D), con el día elegido en un círculo de color y hoy resaltado. Deslizarla MUST mostrar otras semanas;
- una sola línea de estado: el último dato, cuántos datos quedan sin enviar (o "todo enviado") y el enlace "Enviar" cuando hay algo pendiente.

En la tira y en el calendario, los días antes del primer dato guardado y los posteriores a hoy MUST NOT poder elegirse.

El resultado de "Actualizar" MUST verse como un aviso breve, no como texto que queda en la pantalla. La lectura automática MUST NOT mostrar aviso.

Deslizar hacia abajo MUST seguir actualizando. Si la lectura automática encuentra la conexión permanente reconectando, MUST NOT mostrarlo como error: esa conexión lee al conectarse.

#### Scenario: Abrir con datos pendientes
- **WHEN** Santiago abre Hoy con 12 datos sin enviar
- **THEN** ve "Último dato HH:MM · 12 datos sin enviar" y "Enviar" en la misma línea, sin botones grandes

#### Scenario: Elegir un día de la semana pasada
- **WHEN** Santiago desliza la tira hacia la derecha y toca el viernes 25
- **THEN** Hoy muestra el viernes 25, la fecha dice "Viernes 25 de diciembre" y el 25 queda en el círculo de color

#### Scenario: Calendario del mes
- **WHEN** toca la fecha
- **THEN** ve el mes con los días sin datos y los futuros apagados, y tocar un día lo muestra y cierra el calendario

### Requirement: Detalle por grupos

El detalle MUST quedar en tres grupos con encabezado:
1. Actividad: pasos y calorías, cada uno con su gráfico por hora, y los ejercicios del día.
2. Sueño: "Sueño · anoche" en el día de hoy.
3. Corazón y estrés: FC, estrés y SpO2, cada uno con su gráfico.

Cada ejercicio MUST abrir la pestaña Ejercicio. Hoy MUST NOT tener una tabla por hora: lo de cada hora está en los gráficos.

#### Scenario: Día con un ejercicio
- **WHEN** el día tiene un ejercicio "Otro" de 10 min
- **THEN** Actividad lo muestra con hora, duración y kcal, y tocarlo abre Ejercicio

#### Scenario: Final de Hoy
- **WHEN** Santiago baja hasta el final de Hoy
- **THEN** la última tarjeta es SpO2, sin "Por hora"

### Requirement: Objetivos de hoy

Debajo del encabezado y arriba de los grupos, solo en el día de hoy, Hoy MUST mostrar los objetivos. Hoy MUST NOT mostrar casillas de resumen.

- **Calorías y pasos:** MUST verse en dos donas lado a lado, cada una con lo hecho en el centro y "de <objetivo> <unidad>" debajo. Si falta el dato del día, la dona MUST quedar gris con "—", nunca 0.
- **Ejercicio y de pie:** MUST NOT mostrarse en Hoy. La pulsera no manda su avance y, solos, no suman (Santiago, 29/12). Se ven en Objetivos.
- **Sin objetivo:** un objetivo nunca recibido MUST NOT mostrarse. Sin el de calorías ni el de pasos, la tarjeta MUST decir "Cargá tus objetivos".
- **Tocar la tarjeta:** MUST abrir Objetivos con "‹ Hoy", y el botón atrás MUST volver a Hoy.
- **Lector de pantalla:** MUST oír cada avance y cada objetivo.

#### Scenario: Con objetivos
- **WHEN** hoy hay 36 kcal y 404 pasos, y los objetivos son 321 kcal, 5.000 pasos, 50 min de ejercicio y 11 h de pie
- **THEN** se ven las donas "36 · de 321 kcal" y "404 · de 5.000 pasos", sin ejercicio ni de pie

#### Scenario: Otro día
- **WHEN** Hoy muestra un día pasado
- **THEN** no hay objetivos y Actividad queda debajo del encabezado

#### Scenario: Abrir y volver
- **WHEN** Santiago toca la tarjeta y después el botón atrás
- **THEN** ve Objetivos con "‹ Hoy" y vuelve a Hoy

### Requirement: Valores de referencia en cada tarjeta

Las tarjetas Pasos, Calorías, Sueño, Frecuencia cardíaca, Estrés y SpO2 de Hoy MUST tener un ⓘ arriba a la derecha que abre y cierra, dentro de la tarjeta, sus valores de referencia con la fuente y "Referencias generales, no un diagnóstico".
- Donde la fuente cambia con la edad (pasos, sueño, FC máxima), MUST usar la edad del año de nacimiento de Perfil. Sin año de nacimiento, MUST mostrar los rangos de todas las edades.
- MUST NOT usar el IMC: no cambia ninguno de estos rangos.
- La FC máxima MUST ser la misma estimación que usan las zonas de Ejercicio (208 − 0,7 × edad).
- El ⓘ MUST medir 48 dp para tocar, y el lector de pantalla MUST oírlo como botón "Valores de referencia de <tarjeta>", con su estado abierto o cerrado.

#### Scenario: Pasos a los 32 años
- **WHEN** el año de nacimiento da 32 años y Santiago toca el ⓘ de Pasos
- **THEN** lee "Para tu edad (32), el beneficio para la salud sigue subiendo hasta unos 8.000 a 10.000 pasos por día" y la fuente

#### Scenario: Sin año de nacimiento
- **WHEN** no hay año de nacimiento y se abre el ⓘ de Sueño
- **THEN** dice "De 7 a 9 horas por noche entre los 18 y los 64 años; de 7 a 8 desde los 65"

#### Scenario: FC máxima
- **WHEN** la edad es 32 y se abre el ⓘ de Frecuencia cardíaca
- **THEN** dice "Máxima estimada para tu edad: 186 lpm"
