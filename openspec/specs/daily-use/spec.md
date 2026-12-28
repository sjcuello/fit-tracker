# daily-use Specification

## Purpose
TBD - created by archiving change daily-use. Update Purpose after archive.

## Requirements

### Requirement: Lectura al abrir la app

Al abrir la app o volver a ella con una cuenta real y una pulsera vinculada, la app MUST leer la pulsera si la última lectura terminada tiene más de 15 minutos, y enviar solo si toca según la subida agrupada (`batched-upload`). MUST NOT pedir permisos ni mostrar alertas: si falla, el error legible queda en la píldora de estado y en el registro en vivo.

#### Scenario: Última lectura vieja
- **WHEN** la app vuelve al frente y la última lectura tiene más de 15 minutos
- **THEN** lee la pulsera sin que la persona toque nada, y envía si el último envío fue hace 4 horas o más

#### Scenario: Envío reciente
- **WHEN** la app vuelve al frente, la última lectura tiene más de 15 minutos y el último envío fue hace menos de 4 horas
- **THEN** lee la pulsera, no envía y el registro en vivo dice cuándo es el próximo envío

#### Scenario: Lectura reciente
- **WHEN** la app vuelve al frente y la última lectura tiene menos de 15 minutos
- **THEN** no se conecta a la pulsera

#### Scenario: Pulsera ocupada o lejos
- **WHEN** la lectura automática falla o el segundo plano está usando la pulsera
- **THEN** no aparece ninguna alerta y el detalle queda en el registro en vivo

#### Scenario: Sin cuenta, cuenta inventada o sin pulsera
- **WHEN** no hay sesión, la cuenta es Alice o Bob, o no hay pulsera vinculada
- **THEN** no se conecta a la pulsera

### Requirement: Tirar para actualizar

En Hoy, tirar la pantalla hacia abajo MUST hacer lo mismo que tocar "Actualizar".

#### Scenario: Tirar hacia abajo
- **WHEN** la persona tira Hoy hacia abajo
- **THEN** se lee la pulsera y se envía, con el mismo resultado y los mismos mensajes que el botón

### Requirement: Etapas del sueño en la app

La tarjeta de sueño de Hoy MUST mostrar, si la noche tiene etapas, una barra con la proporción de cada etapa y la duración de cada una. Una noche sin etapas MUST mostrar solo la duración, sin inventar proporciones.

#### Scenario: Noche con etapas
- **WHEN** la noche guardada tiene segmentos
- **THEN** se ven profundo, liviano, REM y despierto con su duración, y una barra proporcional

#### Scenario: Noche sin etapas
- **WHEN** la noche no tiene segmentos
- **THEN** se ve la duración y el texto "Sin etapas", sin barra

### Requirement: Abrir un día desde Historial

Tocar un día en Historial MUST abrir Hoy en esa fecha.

#### Scenario: Tocar un día
- **WHEN** la persona toca "sáb 19" en Historial
- **THEN** se abre Hoy mostrando el sábado 19, y Atrás vuelve a Historial

### Requirement: Sueño en el resumen de la web

La vista diaria de la web MUST mostrar una tarjeta de sueño en la fila de resumen, con la duración de la noche que terminó ese día y su puntaje si lo hay, y un enlace a la sección Sueño. Sin noche, MUST decir "Sin datos", nunca 0.

#### Scenario: Día con noche
- **WHEN** hay una noche que termina ese día
- **THEN** la tarjeta muestra su duración y su puntaje

#### Scenario: Día sin noche
- **WHEN** no hay noche que termine ese día
- **THEN** la tarjeta dice "Sin datos"

### Requirement: Controles de la web sin ruido

Con una sola pulsera, la web MUST NOT mostrar los selectores de pulsera y de fuente. Con varias, cada opción MUST distinguirse de las demás aunque compartan fabricante y modelo.

#### Scenario: Una sola pulsera
- **WHEN** la cuenta tiene una pulsera
- **THEN** no hay selectores de pulsera ni de fuente, y se ve esa pulsera

#### Scenario: Nombres repetidos
- **WHEN** dos pulseras tienen el mismo fabricante y modelo
- **THEN** sus opciones se distinguen (por ejemplo, por la fecha en que se agregaron)

#### Scenario: Unidad en la tarjeta de FC
- **WHEN** la tarjeta de FC mínima y máxima se ve a 1280 px y a 320 px
- **THEN** "lpm" no queda sola en otra línea debajo del número

### Requirement: Estado de envío sin adivinar

La pantalla Hoy de la app MUST NOT decir "Al día" hasta haber leído cuántos datos faltan enviar.

#### Scenario: Pantalla cargando
- **WHEN** Hoy todavía no leyó la base local
- **THEN** no muestra la píldora de estado de envío
