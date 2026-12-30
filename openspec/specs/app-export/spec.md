# app-export Specification

## Purpose
Exportar lo que la pulsera dejó en el teléfono: por período (hoy, 7 días, este mes o fechas) como planillas CSV con un leeme, guardadas en una carpeta del teléfono para leerlas o dárselas a un asistente, y una copia completa en JSON para compartir.

## Requirements

### Requirement: Exportar desde el teléfono

La app MUST poder exportar lo guardado en el teléfono. Desde Yo → Tus datos MUST abrir una página "Exportar datos" donde se elige el período y se guarda la exportación en una carpeta del teléfono. La misma página MUST ofrecer además la copia completa en JSON, con lo no medido como `null`, para compartir con la hoja del sistema.

#### Scenario: Exportar desde el teléfono
- **WHEN** la persona toca "Copia completa (JSON)" en Exportar datos
- **THEN** el sistema ofrece compartir un JSON con sus minutos, noches y entrenamientos

### Requirement: Exportar por período

Exportar datos MUST ofrecer cuatro períodos, todos medidos en días del teléfono y hasta el momento actual:
- **Hoy.**
- **Últimos 7 días:** hoy y los 6 anteriores.
- **Este mes:** del 1 a hoy.
- **Elegir fechas:** desde–hasta, con ambos días incluidos. MUST NOT poder elegir días antes del primer dato ni después de hoy, y "Guardar" MUST quedar deshabilitado si "desde" es posterior a "hasta".

Qué entra en un período:
- un minuto por su hora;
- una noche por el día en que terminó, con todas sus etapas;
- un entrenamiento por el día en que empezó.

Antes de guardar, la página MUST decir en una línea cuántos días, minutos, noches y entrenamientos van a salir.

#### Scenario: Este mes
- **WHEN** el 30 de diciembre la persona elige "Este mes"
- **THEN** la línea cuenta los datos del 1 al 30 de diciembre y la exportación no incluye nada de noviembre

#### Scenario: Noche que cruza el período
- **WHEN** se eligen las fechas del 28 al 29 de diciembre y una noche va del 27 a las 23:40 al 28 a las 7:10
- **THEN** la noche sale entera, con sus etapas del 27, porque terminó el 28

#### Scenario: Fechas al revés
- **WHEN** "desde" es el 29 y "hasta" el 28
- **THEN** "Guardar en el teléfono" queda deshabilitado

### Requirement: Planillas CSV legibles

La exportación por período MUST ser una carpeta `fit-tracker AAAA-MM-DD a AAAA-MM-DD` (una sola fecha para un día) con `leeme`, `resumen-diario`, `minutos`, `noches`, `etapas-sueno`, `entrenamientos` y `objetivos`. Cada archivo MUST llevar el período en su nombre (`minutos 2026-12-24 a 2026-12-30.csv`), para que no se pierda al darlo suelto, por ejemplo a un asistente. El `leeme.txt` MUST decir el período, cuándo se exportó, las reglas de lectura (celda vacía no es 0, horas local y UTC, a qué día va una noche o un entrenamiento), qué significa cada columna con su unidad y los límites conocidos de las mediciones.
- **Formato:** UTF-8 con BOM, RFC 4180, decimales con punto.
- **Columnas:** cada nombre MUST decir su unidad, con el valor crudo y el convertido en columnas distintas. Cada hora MUST ir en hora local y en UTC.
- **Ausencias:** un dato ausente MUST quedar como celda vacía, nunca 0; un 0 medido MUST quedar como 0.
- **Resumen diario:** MUST dar los mismos números que Historial para esos días, con los promedios ponderados por medición y la kcal basal estimada solo con el perfil completo.

#### Scenario: Minuto sin SpO2
- **WHEN** un minuto tiene pasos y FC pero no SpO2
- **THEN** su fila en `minutos.csv` tiene la celda de SpO2 vacía

#### Scenario: Mismos números que Historial
- **WHEN** se exportan los últimos 7 días
- **THEN** los pasos, kcal y sueño de cada día en `resumen-diario.csv` son los que muestra Historial en Semana para esos días

#### Scenario: Archivo suelto
- **WHEN** se exportan los últimos 7 días el 30 de diciembre y se sube solo `minutos 2026-12-24 a 2026-12-30.csv` a un asistente
- **THEN** el nombre dice el período, y el `leeme` de la misma carpeta explica sus columnas

#### Scenario: Perfil incompleto
- **WHEN** el perfil no tiene peso
- **THEN** la columna `kcal_basal_estimada` queda vacía en todos los días

### Requirement: Guardar en una carpeta del teléfono

"Guardar en el teléfono" MUST pedir una carpeta con el selector del sistema la primera vez, recordarla y guardar ahí las siguientes exportaciones sin preguntar. Si la carpeta ya no está o se perdió el permiso, MUST volver a pedirla. Cancelar el selector MUST NOT mostrarse como error. Al terminar, un aviso MUST decir dónde quedó la exportación. La página MUST decir, sin diálogo, que la exportación queda sin cifrar en esa carpeta. El registro de Diagnóstico MUST anotar solo cantidades, nunca valores.

#### Scenario: Primera exportación
- **WHEN** la persona toca "Guardar en el teléfono" por primera vez y elige Descargas/fit-tracker
- **THEN** la exportación queda en esa carpeta y el aviso lo dice

#### Scenario: Siguiente exportación
- **WHEN** vuelve a exportar otro período
- **THEN** se guarda en la misma carpeta sin abrir el selector

#### Scenario: Cancelar el selector
- **WHEN** cierra el selector sin elegir
- **THEN** no se guarda nada y no aparece ningún error
