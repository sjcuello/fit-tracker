# app-design Specification

## Purpose
TBD - created by archiving change app-design. Update Purpose after archive.

## Requirements

### Requirement: Modo oscuro opcional y recordado

La web y la app MUST ofrecer Sistema, Claro y Oscuro, aplicar la elección al instante y recordarla por usuario en todas las plataformas.

#### Scenario: Cambio en la web
- **WHEN** el usuario elige Oscuro en la web
- **THEN** la web cambia al instante y la app del mismo usuario abre en oscuro la próxima vez que lee las preferencias

#### Scenario: Sistema
- **WHEN** la preferencia es Sistema
- **THEN** cada cliente sigue el tema del sistema operativo

#### Scenario: Sin red
- **WHEN** la app arranca sin conexión
- **THEN** usa la última preferencia guardada en el teléfono, sin parpadeo

### Requirement: Lenguaje visual común

La app y la web MUST usar los tokens de `design.md`, con contraste AA en claro y oscuro, y MUST mostrar "Sin datos" distinto de un cero.

#### Scenario: Contraste
- **WHEN** se revisa texto y gráficos en los dos temas
- **THEN** el texto llega a 4,5:1 y los gráficos a 3:1

### Requirement: Registro en vivo

La app MUST conservar un registro en tiempo real, visible en Ajustes → Diagnóstico, con lo que hacen el diagnóstico, "Actualizar", los envíos y el segundo plano, sin claves, tokens, MAC completas ni datos de salud más allá de conteos.

#### Scenario: Actualizar desde Hoy
- **WHEN** se toca "Actualizar" en Hoy y después se abre el diagnóstico
- **THEN** el registro muestra la lectura y el envío con su hora, y el error crudo si falló

#### Scenario: Diagnóstico
- **WHEN** se usan los botones del diagnóstico (escanear, LinkParams, Reconectar)
- **THEN** el registro se actualiza en el momento, como hoy

### Requirement: Inicio de la app en Hoy

Con sesión, la app MUST abrir en "Hoy", con las pestañas Hoy, Historial, Ejercicio, Pulsera y Yo abajo. El diagnóstico MUST estar dentro de Pulsera.

#### Scenario: Apertura
- **WHEN** se abre la app con sesión guardada
- **THEN** se ve el día de hoy con pasos, FC y sueño, el botón "Actualizar" y el estado de envío

#### Scenario: Botón Atrás
- **WHEN** se toca Atrás de Android en Historial, Ejercicio, Pulsera o Yo
- **THEN** vuelve a Hoy; en Hoy, sale de la app

#### Scenario: Sin cambios de datos
- **WHEN** se usa "Actualizar", el segundo plano o el diagnóstico
- **THEN** hacen lo mismo que antes del rediseño

### Requirement: Lector de pantalla

Cada elemento que el lector de pantalla enfoca MUST tener un nombre que se entienda solo, con las unidades dichas en palabras cuando la abreviatura se lee mal (kilocalorías, horas, minutos).
- Un número que no abre nada MUST leerse como texto, nunca como botón ni como "desactivado".
- Un control desactivado MUST serlo de verdad (por ejemplo, un día que todavía no pasó).
- Un grupo de textos que describe una sola cosa (nombre, valor y hora de un objetivo) MUST ser una sola parada.
- Todo lo que se toca MUST tener un área de al menos 48 dp, contando `hitSlop`.

#### Scenario: Casilla de promedio en Historial
- **WHEN** el lector de pantalla llega a la casilla de pasos de Historial
- **THEN** oye "pasos: 3.994, 6 de 6 días" sin "desactivado" ni "doble toque para activar"

#### Scenario: Objetivos de hoy
- **WHEN** el lector de pantalla llega a la tarjeta de objetivos de Hoy
- **THEN** oye las calorías con "kilocalorías" y los pasos, cada uno contra su objetivo
