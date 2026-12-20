# web-night-baseline Specification

## Purpose
TBD - created by archiving change web-night-baseline. Update Purpose after archive.

## Requirements

### Requirement: Línea de base nocturna de FC y HRV

La vista Día del dashboard web MUST mostrar, en la tarjeta de sueño, una línea de base por separado para la FC promedio durmiendo y para la HRV promedio, calculada sobre las noches que terminan en los 28 días hasta el día elegido (ese día incluido), con una sola noche por día: la sesión más larga. La línea de base MUST ser la mediana de los valores de las noches que tienen el valor; una noche sin el valor MUST saltearse, nunca contar como 0. Los valores MUST presentarse como los que informa la pulsera, sin interpretación ni lectura médica.

#### Scenario: Base suficiente
- **WHEN** hay al menos 7 noches con el valor en la ventana
- **THEN** la ficha muestra la mediana, cuántas noches la forman y el valor de la última noche de la ventana con su diferencia contra la mediana (más, menos o igual)

#### Scenario: Base insuficiente
- **WHEN** hay menos de 7 noches con el valor en la ventana
- **THEN** la ficha dice "Insuficiente" y "Línea de base insuficiente: N de 7 noches con HRV" (o FC), sin mostrar una mediana

#### Scenario: Noche sin el valor
- **WHEN** una noche de la ventana no tiene el valor
- **THEN** no cuenta para la mediana ni para el total de noches, y no se toma como 0

#### Scenario: Última noche sin el valor
- **WHEN** hay base suficiente y la última noche de la ventana no tiene el valor
- **THEN** la ficha dice que la última noche no tiene el valor, sin diferencia

#### Scenario: Siesta del mismo día
- **WHEN** un día tiene una siesta además de la noche
- **THEN** cuenta solo la sesión más larga de ese día

#### Scenario: Cantidad par de noches
- **WHEN** la cantidad de noches con el valor es par
- **THEN** la mediana es el promedio de los dos valores del medio

#### Scenario: Accesibilidad
- **WHEN** se lee la ficha sin ver colores o con un lector de pantalla
- **THEN** el estado (insuficiente, mediana, diferencia) está escrito en texto, y el bloque se adapta a un ancho de 320 px como el resto de las fichas
