## MODIFIED Requirements

### Requirement: Detalle por grupos

El detalle MUST quedar en tres grupos con encabezado:
1. Actividad: pasos y calorías, cada uno con su gráfico por hora, y los ejercicios del día.
2. Sueño: "Sueño · anoche" en el día de hoy.
3. Corazón y estrés: FC, estrés y SpO2, cada uno con su gráfico.

Cada ejercicio MUST abrir la pestaña Ejercicio. Hoy MUST NOT tener una tabla por hora: lo de cada hora está en los gráficos.

#### Scenario: Día con un ejercicio
- **WHEN** el día tiene un ejercicio "Otro" de 10 min
- **THEN** Actividad lo muestra con hora, duración y kcal, y tocarlo abre Ejercicio

#### Scenario: Final de Hoy
- **WHEN** Santiago baja hasta el final de Hoy
- **THEN** la última tarjeta es SpO2, sin "Por hora"
