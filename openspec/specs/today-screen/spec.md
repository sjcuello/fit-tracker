# today-screen Specification

## Purpose
Cómo se ordena Hoy en la app: un encabezado compacto, el resumen del día en seis casillas, el detalle por grupos y la tabla por hora plegada.

## Requirements

### Requirement: Encabezado compacto

Arriba, Hoy MUST mostrar, para la pulsera:
- si la conexión permanente está conectada o conectando, junto al título;
- un botón "Actualizar" de 48 dp con el ícono ⟳, que el lector anuncia como "Actualizar";
- una sola línea de estado: el último dato, cuántos datos quedan sin enviar (o "todo enviado") y el enlace "Enviar" cuando hay algo pendiente.

Deslizar hacia abajo MUST seguir actualizando. Si la lectura automática encuentra la conexión permanente reconectando, MUST NOT mostrarlo como error: esa conexión lee al conectarse.

#### Scenario: Abrir con datos pendientes
- **WHEN** Santiago abre Hoy con 12 datos sin enviar
- **THEN** ve "Último dato HH:MM · 12 datos sin enviar" y "Enviar" en la misma línea, sin botones grandes

### Requirement: Resumen del día

Debajo del encabezado, Hoy MUST mostrar 6 casillas: pasos, sueño (con el puntaje), FC mínima–máxima, calorías, estrés y SpO2. Tocar una casilla MUST llevar el scroll a su grupo. Un valor ausente MUST verse "—" y MUST NOT verse como 0.

#### Scenario: Día sin SpO2
- **WHEN** el día no tiene mediciones de SpO2
- **THEN** la casilla de SpO2 dice "—"

### Requirement: Detalle por grupos

El detalle MUST quedar en tres grupos con encabezado:
1. Actividad: pasos con su gráfico, calorías y los ejercicios del día.
2. Sueño: "Sueño · anoche" en el día de hoy.
3. Corazón y estrés: FC con su gráfico, estrés y SpO2.

Cada ejercicio MUST abrir la pestaña Ejercicio. La tabla por hora MUST quedar plegada al abrir, con el resumen de lo guardado en el teléfono adentro.

#### Scenario: Día con un ejercicio
- **WHEN** el día tiene un ejercicio "Otro" de 10 min
- **THEN** Actividad lo muestra con hora, duración y kcal, y tocarlo abre Ejercicio

### Requirement: Objetivos de hoy

Arriba de las casillas, solo en el día de hoy, Hoy MUST mostrar "Objetivos de hoy".

- Calorías y pasos MUST tener una barra de avance con lo hecho contra el objetivo ("35 de 321 kcal").
- Si falta el dato del día, MUST decir "sin datos" con el objetivo, nunca 0.
- Ejercicio y de pie MUST mostrar solo su objetivo, con "el avance se ve en la pulsera". La pulsera no manda ese avance y la app MUST NOT inventarlo.
- Un objetivo nunca recibido MUST NOT mostrarse; sin ninguno, la tarjeta MUST decir "Cargá tus objetivos".
- Tocar la tarjeta MUST abrir Objetivos con "‹ Hoy", y el botón atrás MUST volver a Hoy.
- El lector de pantalla MUST oír cada avance y cada objetivo.

#### Scenario: Con objetivos
- **WHEN** hoy hay 35 kcal y 391 pasos, y los objetivos son 321 kcal, 5.000 pasos, 50 min de ejercicio y 11 h de pie
- **THEN** se lee "35 de 321 kcal", "391 de 5.000 pasos" y "Ejercicio 50 min · De pie 11 h: el avance se ve en la pulsera"

#### Scenario: Otro día
- **WHEN** Hoy muestra un día pasado
- **THEN** no hay "Objetivos de hoy"

#### Scenario: Abrir y volver
- **WHEN** Santiago toca la tarjeta y después el botón atrás
- **THEN** ve Objetivos con "‹ Hoy" y vuelve a Hoy
