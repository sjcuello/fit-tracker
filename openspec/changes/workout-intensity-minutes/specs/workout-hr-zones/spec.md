## ADDED Requirements

### Requirement: Minutos de intensidad

Los minutos de intensidad MUST contarse de los minutos enteros con FC dentro de entrenamientos: moderado si su FC (el medio de su mínima y su máxima) está entre 64 % y menos de 77 % de la FC máxima; vigoroso desde 77 %. El equivalente MUST ser moderados + 2 × vigorosos. Un minuto sin FC MUST NOT sumar. La función MUST ser pura, estar en `packages/algorithms` y declarar su versión (`intensity@1`). Sin FC máxima MUST NOT haber minutos de intensidad.

#### Scenario: Umbrales
- **WHEN** la FC máxima es 200 y los minutos marcan 127, 128, 153, 154 y 190 lpm
- **THEN** hay 2 moderados (128 y 153), 2 vigorosos (154 y 190) y el equivalente es 6

#### Scenario: Sin FC
- **WHEN** un entrenamiento no tiene ningún minuto con FC
- **THEN** suma 0 moderados y 0 vigorosos, y la semana no inventa minutos
