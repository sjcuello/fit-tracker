## REMOVED Requirements

### Requirement: Resumen del día

**Reason**: las seis casillas repetían lo que ya muestran las donas y los grupos de abajo (Santiago, 30/12).
**Migration**: cada valor se lee en su grupo: pasos y calorías en Actividad, el sueño y su puntaje en Sueño, FC, estrés y SpO2 en Corazón y estrés.

## MODIFIED Requirements

### Requirement: Objetivos de hoy

Debajo del encabezado y arriba de los grupos, solo en el día de hoy, Hoy MUST mostrar los objetivos. Hoy MUST NOT mostrar casillas de resumen.

- **Calorías y pasos:** MUST verse en dos donas lado a lado, cada una con lo hecho en el centro y "de <objetivo> <unidad>" debajo. Si falta el dato del día, la dona MUST quedar gris con "—", nunca 0.
- **Ejercicio y de pie:** MUST NOT mostrarse en Hoy. La pulsera no manda su avance y, solos, no suman (Santiago, 29/12). Se ven en Objetivos.
- **Sin objetivo:** un objetivo nunca recibido MUST NOT mostrarse. Sin el de calorías ni el de pasos, la tarjeta MUST decir "Cargá tus objetivos".
- **Tocar la tarjeta:** MUST abrir Objetivos con "‹ Hoy", y el botón atrás MUST volver a Hoy.
- **Lector de pantalla:** MUST oír cada avance y cada objetivo.

#### Scenario: Con objetivos
- **WHEN** hoy hay 36 kcal y 404 pasos, y los objetivos son 321 kcal, 5.000 pasos, 50 min de ejercicio y 11 h de pie
- **THEN** se ven las donas "36 · de 321 kcal" y "404 · de 5.000 pasos", sin ejercicio ni de pie

#### Scenario: Otro día
- **WHEN** Hoy muestra un día pasado
- **THEN** no hay objetivos y Actividad queda debajo del encabezado

#### Scenario: Abrir y volver
- **WHEN** Santiago toca la tarjeta y después el botón atrás
- **THEN** ve Objetivos con "‹ Hoy" y vuelve a Hoy
