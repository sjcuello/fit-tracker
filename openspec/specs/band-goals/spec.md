# band-goals Specification

## Purpose
Objetivos de actividad de la Band 10 en la app: guardar los que manda la pulsera al cambiarlos y fijarlos desde el teléfono, con lo nunca recibido como sin dato.

## Requirements

### Requirement: Objetivos que manda la pulsera

Cuando la pulsera manda un objetivo por DataSync (`0x37/0x01` del paquete `in.huawei.motion`), la app MUST guardarlo en el teléfono con su valor y su hora. Las calorías MUST pasarse de cal a kcal. Un objetivo que nunca llegó MUST quedar sin dato, nunca 0.

#### Scenario: Calorías cambiadas en la pulsera
- **WHEN** la pulsera manda 900200007 con valor 340000
- **THEN** el objetivo de calorías queda en 340 kcal con la hora que mandó

#### Scenario: Objetivo nunca recibido
- **WHEN** la pulsera nunca mandó el objetivo de pasos
- **THEN** Objetivos dice "Sin dato" para pasos

### Requirement: Fijar un objetivo

En Yo → Objetivos, la persona MUST poder fijar cada objetivo dentro de estos rangos:

| Objetivo | Rango | Paso de − / + |
|---|---|---|
| Calorías | 10 a 5.000 kcal | 10 |
| Ejercicio | 1 a 600 min | 5 |
| De pie | 1 a 24 h | 1 |
| Pasos | 100 a 100.000 | 500 |

La pantalla:

- MUST mostrar los objetivos en el orden de los anillos de la pulsera (calorías, ejercicio, de pie), con pasos al final;
- MUST mostrar el valor actual de cada uno y desde cuándo, o "Sin dato";
- MUST permitir cambiar el valor con − / + o escribiéndolo;
- MUST mostrar "Guardar <valor>" solo cuando el valor cambió.

Al guardar:

- La app MUST mandarlo por la conexión permanente con `configAction = 1`, sin esperar respuesta, porque la pulsera no responde.
- Después MUST guardarlo como el valor actual.
- Sin la pulsera conectada, guardar MUST estar deshabilitado y la pantalla MUST decir por qué.
- Un valor fuera de rango MUST NOT mandarse.

#### Scenario: Fijar pasos
- **WHEN** la pulsera está conectada y la persona guarda 7777 pasos
- **THEN** la app manda 900200006 con 7777 y muestra "7.777 pasos" con "desde hace un momento"

#### Scenario: Fuera de rango
- **WHEN** la persona escribe 50 en pasos
- **THEN** ve "Entre 100 y 100.000 pasos" y no puede guardar

#### Scenario: Sin conexión
- **WHEN** la conexión permanente está reconectando
- **THEN** Guardar está deshabilitado y la pantalla dice que hace falta la pulsera conectada

#### Scenario: Botones − y +
- **WHEN** el objetivo de calorías es 321 kcal y la persona toca +
- **THEN** el valor pasa a 330 y aparece "Guardar 330 kcal"

### Requirement: Objetivos con lector de pantalla

En Objetivos, el nombre, el anillo, el valor y la hora de cada objetivo MUST ser una sola parada. Los botones − y + MUST decir qué objetivo cambian y cuánto ("Calorías: bajar 10"), y al tocarlos MUST anunciar el valor nuevo con su unidad en palabras. El campo MUST llamarse por su objetivo y su unidad ("De pie: nuevo objetivo, en horas").

#### Scenario: Bajar calorías
- **WHEN** con TalkBack se toca − en Calorías con 321 kcal
- **THEN** se anuncia "310 kilocalorías"

### Requirement: Cambio de objetivos sin lectura

Con la conexión permanente, cuando la pulsera manda `07/0f` con `01:03` (lo manda al cambiar objetivos en ella), la app MUST NOT leer la pulsera y MUST anotarlo en el registro. Con cualquier otro valor de `07/0f`, la app MUST leerla como antes.

#### Scenario: Objetivo cambiado en la pulsera
- **WHEN** llega `07/0f` con `01:03`
- **THEN** el registro dice "objetivos cambiados (07/0f 01:03), sin lectura" y no hay lectura

#### Scenario: Fin de un entrenamiento
- **WHEN** llega `07/0f` con `01:08`
- **THEN** la app lee la pulsera y arma el resumen del entrenamiento

### Requirement: Historial de objetivos

Cada vez que la app guarda un objetivo (lo manda la pulsera o se fija desde Objetivos), MUST agregarlo con su valor y su hora a un historial en el teléfono. El historial MUST empezar con los objetivos ya guardados y MUST NOT inventar valores anteriores. No se sincroniza.

#### Scenario: Calorías cambiadas dos veces
- **WHEN** el objetivo de calorías pasa de 340 a 350 kcal
- **THEN** el historial de calorías tiene 340 y 350, cada uno con su hora

#### Scenario: Primer cambio después de actualizar la app
- **WHEN** ya había un objetivo de pasos guardado y se fija uno nuevo
- **THEN** el historial de pasos tiene el anterior con su hora y el nuevo
