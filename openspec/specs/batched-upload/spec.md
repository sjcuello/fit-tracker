# batched-upload Specification

## Purpose
TBD - created by archiving change batched-upload. Update Purpose after archive.

## Requirements

### Requirement: Subida agrupada en los envíos automáticos

Los envíos automáticos (segundo plano, lectura al abrir o volver a la app) MUST enviar solo si no hubo un envío que terminó bien o si pasaron al menos 4 horas desde el último; un reloj que volvió para atrás MUST contar como que toca enviar. La lectura de la pulsera MUST NOT esperar por esto. Lo que no se envía MUST quedar en el teléfono sin cambios en el outbox.

#### Scenario: Primer envío automático
- **WHEN** nunca hubo un envío que terminó bien y una corrida automática lee la pulsera
- **THEN** envía enseguida

#### Scenario: Antes de la hora
- **WHEN** el último envío terminó hace menos de 4 horas y una corrida automática lee la pulsera
- **THEN** guarda lo leído, no envía y el registro en vivo dice "Envío: se agrupa, el próximo a las HH:MM"

#### Scenario: Pasada la hora
- **WHEN** el último envío terminó hace 4 horas o más
- **THEN** la corrida automática lee y envía

#### Scenario: Reloj hacia atrás
- **WHEN** la hora del teléfono es anterior a la del último envío
- **THEN** la corrida automática envía

#### Scenario: Envío fallido
- **WHEN** el envío falla (sin conexión, sesión vencida)
- **THEN** no cuenta como último envío y la próxima corrida automática vuelve a intentar

### Requirement: Los envíos manuales no esperan

"Enviar" y "Actualizar" MUST enviar enseguida, sin mirar el intervalo, y un envío que termina bien MUST reiniciar el intervalo.

#### Scenario: Tocar Enviar o Actualizar antes de la hora
- **WHEN** el último envío fue hace 10 minutos y la persona toca "Enviar" o "Actualizar"
- **THEN** se envía lo pendiente enseguida

### Requirement: Lo diferido se ve

Mientras lo leído espera la próxima subida, la línea de estado de Hoy MUST seguir mostrando "N datos sin enviar". Ajustes → Conexión y lectura MUST decir cada cuánto sube y, si hay un envío esperando, la hora del próximo envío en la misma línea ("· próximo envío HH:MM").

#### Scenario: Datos esperando la subida
- **WHEN** una corrida automática leyó y agrupó el envío
- **THEN** Hoy muestra "N datos sin enviar" con el enlace "Enviar", y Ajustes dice "próximo envío HH:MM"
