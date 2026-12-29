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
