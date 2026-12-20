# app-sleep-details Specification

## Purpose
TBD - created by archiving change app-sleep-details. Update Purpose after archive.

## Requirements

### Requirement: Promedios de la noche en Hoy

La tarjeta de sueño de Hoy MUST mostrar, además del puntaje y el horario, la FC promedio durmiendo, la HRV promedio, la SpO2 promedio y las respiraciones por minuto de la noche, leídas de los datos guardados en el teléfono y con los mismos nombres que la web. Un valor ausente MUST mostrarse como ausente ("—") y MUST NOT mostrarse como 0. Los cuatro valores MUST estar en la descripción para lector de pantalla.

#### Scenario: Noche con todos los promedios
- **WHEN** la noche guardada tiene FC 58, HRV 42, SpO2 95 y 14,5 respiraciones por minuto
- **THEN** la tarjeta muestra "FC promedio durmiendo 58 lpm", "HRV promedio 42 ms", "SpO2 promedio 95 %" y "Respiraciones por minuto 14,5"

#### Scenario: Promedio que la pulsera no mandó
- **WHEN** la noche no tiene SpO2 guardada
- **THEN** "SpO2 promedio" se muestra con "—" y no con 0

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla lee la tarjeta de sueño
- **THEN** dice los cuatro promedios con su nombre, además de duración, horario, puntaje y etapas

### Requirement: FC por día en el Historial

Cada fila del Historial MUST mostrar la FC mínima–máxima del día en lpm, o "—" si no hay mediciones de FC ese día, nunca 0. La fila MUST entrar en un teléfono de unos 360 dp de ancho y la leyenda de columnas MUST nombrar la FC.

#### Scenario: Día con FC
- **WHEN** el día tiene mediciones de FC entre 52 y 131 lpm
- **THEN** la fila muestra "52–131"

#### Scenario: Día sin FC
- **WHEN** el día no tiene mediciones de FC
- **THEN** la columna de FC muestra "—"
