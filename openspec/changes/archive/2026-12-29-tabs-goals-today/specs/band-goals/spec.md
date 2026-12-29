## MODIFIED Requirements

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
